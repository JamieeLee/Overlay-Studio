// SPDX-License-Identifier: MIT
#pragma once
#include "mirror-session.hpp"
#include <array>
constexpr uint32_t W=320,H=180;
void require(bool condition,const char *message) { if(!condition) throw std::runtime_error(message); }
struct Server {
  [[maybe_unused]] SocketRuntime runtime;
  Connection listener,peer;
  uint16_t port=0;
  Server() {
    listener.fd=socket(AF_INET,SOCK_STREAM,IPPROTO_TCP);
    require(listener.fd!=invalid_socket,"listener socket");
    sockaddr_in addr{}; addr.sin_family=AF_INET; addr.sin_addr.s_addr=htonl(INADDR_LOOPBACK);
    require(bind(listener.fd,reinterpret_cast<sockaddr*>(&addr),sizeof(addr))==0,"bind loopback");
#ifdef _WIN32
    int size=sizeof(addr);
#else
    socklen_t size=sizeof(addr);
#endif
    require(getsockname(listener.fd,reinterpret_cast<sockaddr*>(&addr),&size)==0,"local port");
    port=ntohs(addr.sin_port);
    require(listen(listener.fd,4)==0,"listen");
  }
  void close_peer() {
    if(peer.fd!=invalid_socket) { close_socket(peer.fd); peer.fd=invalid_socket; }
  }
  void accept_peer() {
    close_peer();
    fd_set set; FD_ZERO(&set); FD_SET(listener.fd,&set); timeval wait{5,0};
#ifdef _WIN32
    constexpr int nfds=0;
#else
    const int nfds=listener.fd+1;
#endif
    require(select(nfds,&set,nullptr,nullptr,&wait)==1,"receiver did not connect");
    peer.fd=accept(listener.fd,nullptr,nullptr);
    require(peer.fd!=invalid_socket,"accept receiver");
  }
  void send_bytes(const std::vector<uint8_t>& bytes) {
    size_t offset=0;
    while(offset<bytes.size()) {
#ifdef _WIN32
      auto n=send(peer.fd,reinterpret_cast<const char*>(bytes.data()+offset),static_cast<int>(bytes.size()-offset),0);
#else
      auto n=send(peer.fd,bytes.data()+offset,bytes.size()-offset,MSG_NOSIGNAL);
#endif
      require(n>0,"send fixture");
      offset+=static_cast<size_t>(n);
    }
  }
  void send_frame(uint32_t seq,uint8_t red,bool invalid=false,uint32_t w=W,uint32_t h=H) {
    std::vector<uint8_t> rgba(w*h*4,0);
    for(uint32_t y=0;y<h;y++) for(uint32_t x=0;x<w;x++) {
      auto i=(y*w+x)*4;
      if(x<w/3) { rgba[i]=red; rgba[i+3]=255; }
      else if(x<2*w/3) { rgba[i]=255; rgba[i+3]=128; }
    }
    uLongf size=compressBound(static_cast<uLong>(rgba.size()));
    std::vector<uint8_t> bytes(header_size+size);
    require(compress2(bytes.data()+header_size,&size,rgba.data(),static_cast<uLong>(rgba.size()),1)==Z_OK,"fixture compression");
    bytes.resize(header_size+size);
    bytes[0]='O'; bytes[1]='S'; bytes[2]='P'; bytes[3]='1';
    const std::array<uint32_t,5> fields{w,h,seq,static_cast<uint32_t>(size),
      static_cast<uint32_t>(crc32(0,rgba.data(),static_cast<uInt>(rgba.size())))^(invalid?1u:0u)};
    for(size_t i=0;i<fields.size();i++) for(size_t n=0;n<4;n++)
      bytes[4+i*4+n]=static_cast<uint8_t>(fields[i]>>(24-8*n));
    send_bytes(bytes);
  }
};
