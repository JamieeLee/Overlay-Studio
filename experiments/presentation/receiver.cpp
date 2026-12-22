// SPDX-License-Identifier: MIT
// Loopback-only proof. Not linked to Studio or OBS. Receives complete, straight
// RGBA8 frames; exactly one atomic decoded frame can reach the eventual source.
#include <array>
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
  ~Connection() { if (fd != invalid_socket) close_socket(fd); }
};
constexpr uint32_t max_width = 3840, max_height = 2160;
constexpr size_t header_size = 24;
static uint32_t be32(const uint8_t* b) {
  return (uint32_t(b[0])<<24)|(uint32_t(b[1])<<16)|(uint32_t(b[2])<<8)|uint32_t(b[3]);
}
// EOF only counts as clean when between complete frame headers.
static bool read_exact(Socket fd, uint8_t* bytes, size_t n, bool allow_eof=false) {
  size_t offset=0;
  while(offset<n) {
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
static bool receive_frame(Socket fd, uint32_t last, Frame& out) {
  std::array<uint8_t,header_size> header{};
  if(!read_exact(fd,header.data(),header.size(),true)) return false;
  if(header[0]!='O'||header[1]!='S'||header[2]!='P'||header[3]!='1') throw std::runtime_error("bad magic");
  Frame candidate;
  candidate.width=be32(&header[4]); candidate.height=be32(&header[8]);
  candidate.sequence=be32(&header[12]); const auto packed=be32(&header[16]); candidate.checksum=be32(&header[20]);
  if(!candidate.width||candidate.width>max_width||!candidate.height||candidate.height>max_height||candidate.sequence<=last)
    throw std::runtime_error("invalid dimensions or stale sequence");
  const auto bytes=static_cast<uLong>(candidate.width)*candidate.height*4;
  if(!packed||packed>compressBound(bytes)) throw std::runtime_error("invalid compressed size");
  std::vector<uint8_t> compressed(packed);
  read_exact(fd, compressed.data(), compressed.size());
  candidate.rgba.resize(bytes);
  uLongf decoded=bytes;
  uLong consumed=packed;
  if(uncompress2(candidate.rgba.data(),&decoded,compressed.data(),&consumed)!=Z_OK||decoded!=bytes||consumed!=packed)
    throw std::runtime_error("invalid compressed frame");
  if(crc32(0,candidate.rgba.data(),bytes)!=candidate.checksum) throw std::runtime_error("frame checksum mismatch");
  out=std::move(candidate);
  return true;
}
int main(int argc,char** argv) {
  try {
    if(argc!=2) throw std::runtime_error("usage: receiver LOOPBACK_PORT");
    size_t end=0; const auto port=std::stoul(argv[1],&end);
    if(end!=std::string(argv[1]).size()||!port||port>65535) throw std::runtime_error("invalid port");
    [[maybe_unused]] SocketRuntime runtime;
    Connection conn;
    conn.fd=socket(AF_INET,SOCK_STREAM,IPPROTO_TCP);
    if(conn.fd==invalid_socket) throw std::runtime_error("socket failed");
#ifdef _WIN32
    const DWORD timeout=3000;
#else
    const timeval timeout{3,0};
#endif
    if(setsockopt(conn.fd,SOL_SOCKET,SO_RCVTIMEO,reinterpret_cast<const char*>(&timeout),sizeof(timeout))!=0)
      throw std::runtime_error("socket timeout setup");
    sockaddr_in addr{}; addr.sin_family=AF_INET; addr.sin_addr.s_addr=htonl(INADDR_LOOPBACK); addr.sin_port=htons(static_cast<uint16_t>(port));
    if(connect(conn.fd,reinterpret_cast<sockaddr*>(&addr),sizeof(addr))!=0) throw std::runtime_error("connect failed");
    Frame frame; uint32_t last=0;
    while(receive_frame(conn.fd,last,frame)) {
      last=frame.sequence;
      // The future OBS adapter gets exactly this frame, with full dimensions,
      // stride width*4 and straight alpha. A failed frame never gets here.
      std::cout<<frame.sequence<<" "<<frame.width<<" "<<frame.height<<" "<<frame.checksum<<std::endl;
    }
    return 0;
  } catch(const std::exception& e) {
    std::cerr<<e.what()<<std::endl;
    return 1;
  }
}
