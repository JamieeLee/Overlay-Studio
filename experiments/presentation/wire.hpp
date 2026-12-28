// SPDX-License-Identifier: MIT
#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <sys/types.h>
#include <cstdint>
#include <cstdlib>
#include <iostream>
#include <limits>
#include <stdexcept>
#include <string>
#include <vector>
#include <zlib.h>
#ifdef _WIN32
#include <winsock2.h>
#include <ws2tcpip.h>
using Socket = SOCKET;
constexpr Socket invalid_socket = INVALID_SOCKET;
static void close_socket(Socket s) { closesocket(s); }
struct SocketRuntime {
  SocketRuntime() { WSADATA data{}; if (WSAStartup(MAKEWORD(2,2), &data)) throw std::runtime_error("Winsock startup"); }
  ~SocketRuntime() { WSACleanup(); }
};
#else
#include <arpa/inet.h>
#include <sys/socket.h>
#include <unistd.h>
using Socket = int;
constexpr Socket invalid_socket = -1;
static void close_socket(Socket s) { close(s); }
struct SocketRuntime {};
#endif
struct Connection {
  Socket fd = invalid_socket;
  Connection()=default;
  Connection(const Connection&)=delete;
  Connection& operator=(const Connection&)=delete;
  ~Connection() { if (fd != invalid_socket) close_socket(fd); }
};
constexpr uint32_t max_width = 3840, max_height = 2160;
constexpr size_t header_size = 24;
static uint32_t be32(const uint8_t* b) {
  return (uint32_t(b[0])<<24)|(uint32_t(b[1])<<16)|(uint32_t(b[2])<<8)|uint32_t(b[3]);
}
// EOF only counts as clean when between complete frame headers.
using Deadline = std::chrono::steady_clock::time_point;
static bool read_exact(Socket fd, uint8_t* bytes, size_t n, Deadline deadline, bool allow_eof=false,const std::atomic<bool>* stopping=nullptr) {
  size_t offset=0;
  while(offset<n) {
    if(stopping&&stopping->load()) throw std::runtime_error("frame receive cancelled");
    const auto remaining=std::chrono::duration_cast<std::chrono::microseconds>(deadline-std::chrono::steady_clock::now()).count();
    if(remaining<=0) throw std::runtime_error("frame receive deadline");
    // Winsock shutdown from another thread does not reliably interrupt an
    // in-progress select. Poll cancellation at most every 50 ms, without
    // extending the absolute frame deadline or spinning on idle sockets.
    const auto slice=stopping?std::min<int64_t>(remaining,50000):remaining;
    timeval wait{static_cast<long>(slice/1000000),static_cast<long>(slice%1000000)};
  #ifdef _WIN32
    constexpr int nfds=0;
#else
    if(fd>=FD_SETSIZE) throw std::runtime_error("socket descriptor exceeds select capacity");
    const int nfds=fd+1;
#endif
    fd_set readable; FD_ZERO(&readable); FD_SET(fd,&readable);
    const int ready=select(nfds,&readable,nullptr,nullptr,&wait);
    if(ready<0) throw std::runtime_error("frame receive select failed");
    if(!ready) continue;
    if(stopping&&stopping->load()) throw std::runtime_error("frame receive cancelled");
    auto got=recv(fd, reinterpret_cast<char*>(bytes+offset), static_cast<int>(n-offset), 0);
    if(got==0 && offset==0 && allow_eof) return false;
    if(got<=0) throw std::runtime_error("truncated frame or receive timeout");
    offset+=static_cast<size_t>(got);
  }
  return true;
}
struct Frame {
  uint32_t width=0,height=0,sequence=0,checksum=0;
  std::vector<uint8_t> rgba;
};
static bool receive_frame(Socket fd, uint32_t last, Frame& out,const std::atomic<bool>* stopping=nullptr) {
  const auto deadline=std::chrono::steady_clock::now()+std::chrono::seconds(3);
  std::array<uint8_t,header_size> header{};
  if(!read_exact(fd,header.data(),header.size(),deadline,true,stopping)) return false;
  if(header[0]!='O'||header[1]!='S'||header[2]!='P'||header[3]!='1') throw std::runtime_error("bad magic");
  Frame candidate;
  candidate.width=be32(&header[4]); candidate.height=be32(&header[8]);
  candidate.sequence=be32(&header[12]); const auto packed=be32(&header[16]); candidate.checksum=be32(&header[20]);
  if(!candidate.width||candidate.width>max_width||!candidate.height||candidate.height>max_height||candidate.sequence<=last)
    throw std::runtime_error("invalid dimensions or stale sequence");
  const auto bytes=static_cast<uLong>(candidate.width)*candidate.height*4;
  if(!packed||packed>compressBound(bytes)) throw std::runtime_error("invalid compressed size");
  std::vector<uint8_t> compressed(packed);
  read_exact(fd, compressed.data(), compressed.size(),deadline,false,stopping);
  candidate.rgba.resize(bytes);
  uLongf decoded=bytes;
  uLong consumed=packed;
  if(uncompress2(candidate.rgba.data(),&decoded,compressed.data(),&consumed)!=Z_OK||decoded!=bytes||consumed!=packed)
    throw std::runtime_error("invalid compressed frame");
  if(crc32(0,candidate.rgba.data(),bytes)!=candidate.checksum) throw std::runtime_error("frame checksum mismatch");
  out=std::move(candidate);
  return true;
}
