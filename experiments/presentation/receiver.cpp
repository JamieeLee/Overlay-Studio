// SPDX-License-Identifier: MIT
// Loopback-only proof. Not linked to Studio or OBS. Receives complete, straight
// RGBA8 frames; exactly one atomic decoded frame can reach the eventual source.
#include "wire.hpp"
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
