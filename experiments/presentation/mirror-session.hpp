// SPDX-License-Identifier: MIT
#pragma once
#include "wire.hpp"
#include <atomic>
#include <condition_variable>
#include <memory>
#include <mutex>
#include <thread>
#ifndef _WIN32
#include <fcntl.h>
#include <cerrno>
#endif

// Bound connect even when the local listener backlog is full.
static bool connect_loopback(Socket fd,const sockaddr_in& addr) {
#ifdef _WIN32
  u_long mode=1;
  if(ioctlsocket(fd,FIONBIO,&mode)!=0) return false;
#else
  const int flags=fcntl(fd,F_GETFL,0);
  if(fd>=FD_SETSIZE||flags<0||fcntl(fd,F_SETFL,flags|O_NONBLOCK)<0) return false;
#endif
  bool connected=connect(fd,reinterpret_cast<const sockaddr*>(&addr),sizeof(addr))==0;
  if(!connected) {
#ifdef _WIN32
    const bool pending=WSAGetLastError()==WSAEWOULDBLOCK;
    constexpr int nfds=0;
#else
    const bool pending=errno==EINPROGRESS;
    const int nfds=fd+1;
#endif
    if(pending) {
      fd_set writable,errors; FD_ZERO(&writable); FD_ZERO(&errors);
      FD_SET(fd,&writable); FD_SET(fd,&errors);
      timeval wait{0,250000};
      if(select(nfds,nullptr,&writable,&errors,&wait)>0) {
        int error=0;
#ifdef _WIN32
        int len=sizeof(error);
#else
        socklen_t len=sizeof(error);
#endif
        connected=getsockopt(fd,SOL_SOCKET,SO_ERROR,reinterpret_cast<char*>(&error),&len)==0&&error==0;
      }
    }
  }
#ifdef _WIN32
  mode=0;
  return ioctlsocket(fd,FIONBIO,&mode)==0&&connected;
#else
  return fcntl(fd,F_SETFL,flags)==0&&connected;
#endif
}

// One separate worker per source. The render thread never touches the network.
// A disconnect, invalid frame or timeout removes the last frame, not just the socket.
class MirrorSession {
  const uint16_t port;
  const uint32_t width,height;
  std::atomic<bool> stopping{false};
  std::mutex mutex;
  std::condition_variable wake;
  Socket current=invalid_socket;
  std::shared_ptr<const Frame> latest;
  std::thread worker;

  void run() noexcept {
    try {
      [[maybe_unused]] SocketRuntime runtime;
      while(!stopping) {
        Connection connection;
        connection.fd=socket(AF_INET,SOCK_STREAM,IPPROTO_TCP);
        if(connection.fd!=invalid_socket) {
          {
            std::lock_guard<std::mutex> lock(mutex);
            if(stopping) break;
            current=connection.fd;
          }
          sockaddr_in addr{}; addr.sin_family=AF_INET;
          addr.sin_addr.s_addr=htonl(INADDR_LOOPBACK); addr.sin_port=htons(port);
          try {
            // Loopback only; cancellation shuts down the descriptor. No DNS or LAN.
            if(!stopping && connect_loopback(connection.fd,addr)) {
              uint32_t seq=0;
              while(!stopping) {
                auto frame=std::make_shared<Frame>();
                if(!receive_frame(connection.fd,seq,*frame,&stopping)) break;
                if(frame->width!=width||frame->height!=height) break;
                seq=frame->sequence;
                std::lock_guard<std::mutex> lock(mutex);
                if(!stopping) latest=std::move(frame);
              }
            }
          } catch(const std::exception&) { /* Never display a partially decoded frame. */ }
          {
            std::lock_guard<std::mutex> lock(mutex);
            latest.reset();
            current=invalid_socket;
          }
        }
        std::unique_lock<std::mutex> lock(mutex);
        wake.wait_for(lock,std::chrono::milliseconds(100),[this]{return stopping.load();});
      }
    } catch(const std::exception&) { /* failed runtime initialization: remain transparent */ }
    std::lock_guard<std::mutex> lock(mutex);
    latest.reset();
    current=invalid_socket;
  }
public:
  MirrorSession(uint16_t p,uint32_t w,uint32_t h):port(p),width(w),height(h),worker([this]{run();}) {}
  MirrorSession(const MirrorSession&)=delete;
  MirrorSession& operator=(const MirrorSession&)=delete;
  ~MirrorSession() {
    stopping=true;
    {
      std::lock_guard<std::mutex> lock(mutex);
      if(current!=invalid_socket) {
#ifdef _WIN32
        shutdown(current,SD_BOTH);
#else
        shutdown(current,SHUT_RDWR);
#endif
      }
    }
    wake.notify_all();
    worker.join();
  }
  std::shared_ptr<const Frame> snapshot() {
    std::lock_guard<std::mutex> lock(mutex);
    return latest;
  }
};
