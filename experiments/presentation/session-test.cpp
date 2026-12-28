// SPDX-License-Identifier: MIT
#include "fixture-server.hpp"
#include <functional>

int main() {
  try {
    Server a,b;
    auto one=std::make_unique<MirrorSession>(a.port,W,H);
    auto two=std::make_unique<MirrorSession>(b.port,W,H);
    a.accept_peer(); b.accept_peer();
    auto expect=[](MirrorSession& session,uint32_t sequence,uint8_t red=0) {
      const auto end=std::chrono::steady_clock::now()+std::chrono::seconds(5);
      do {
        auto frame=session.snapshot();
        if(!sequence&&!frame) return;
        if(frame&&frame->sequence==sequence&&frame->rgba[0]==red) return;
        std::this_thread::sleep_for(std::chrono::milliseconds(10));
      } while(std::chrono::steady_clock::now()<end);
      throw std::runtime_error("unexpected receiver mailbox state");
    };
    expect(*one,0); a.send_frame(1,70); b.send_frame(1,120);
    expect(*one,1,70); expect(*two,1,120);
    auto retained=one->snapshot();
    for(uint32_t i=2;i<10;i++)a.send_frame(i,static_cast<uint8_t>(i));
    expect(*one,9,9); require(retained->sequence==1&&retained->rgba[0]==70,"immutable consumer snapshot");
    a.send_frame(10,100,true); expect(*one,0);
    expect(*two,1,120);
    a.accept_peer(); a.send_frame(1,90); expect(*one,1,90);
    a.send_frame(2,90,false,W/2,H); expect(*one,0);
    a.accept_peer(); a.send_frame(1,80); expect(*one,1,80);
    a.close_peer(); expect(*one,0);
    a.accept_peer(); a.send_frame(1,60); expect(*one,1,60);
    const auto deadlineStart=std::chrono::steady_clock::now();
    a.send_bytes({'O'});
    std::this_thread::sleep_for(std::chrono::milliseconds(1800));
    a.send_bytes({'S'});
    expect(*one,0);
    require(std::chrono::steady_clock::now()-deadlineStart<std::chrono::milliseconds(3700),"deadline may not extend on partial header");
    a.accept_peer(); a.send_frame(1,40); expect(*one,1,40);
    expect(*one,0); // independent absolute idle deadline
    a.accept_peer();
    // Stall mid-header; worker destruction must cancel a live recv and join.
    a.send_bytes({'O','S'});
    // Ensure the worker is waiting mid-frame, not just about to enter the read.
    std::this_thread::sleep_for(std::chrono::milliseconds(100));
    const auto start=std::chrono::steady_clock::now();
    one.reset(); two.reset();
    const auto elapsed=std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now()-start);
    std::cout<<"Receiver shutdown milliseconds: "<<elapsed.count()<<std::endl;
    require(elapsed<std::chrono::seconds(1),"bounded shutdown");
    std::cout<<"PASS: independent native receiver sessions, latest ownership, reconnect, invalid input, idle, cancellation"<<std::endl;
    return 0;
  } catch(const std::exception& e) { std::cerr<<e.what()<<std::endl; return 1; }
}
