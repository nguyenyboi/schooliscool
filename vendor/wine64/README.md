Runs 64-bit Windows programs in the browser for Test OS (js/osexe.js).

It is a whole small 64-bit PC (384 MB of memory, 800x600 screen, no sound, no 3D, no internet), saved at the moment its desktop was ready, so it never has to start up. The program and its folder go in on a second disk, and what the program saves comes back the same way.

- `frame.html`: the sealed page that shows the screen. `worker.js`: runs the PC next to the page. Both made for this site.
- `pc.js`, `pc.wasm`: Bochs 3.0, GNU LGPL 2.1 or later, changed a little and built with Emscripten. Source: https://sourceforge.net/projects/bochs/files/bochs/3.0/ plus `source/bochs.patch` and `source/web.cc`. It includes the unpacker from Zstandard 1.5.7 (BSD license, https://github.com/facebook/zstd).
- `disk.bin`: the PC's disk (squashfs, packed with Zstandard). `memory.bin`, `state.bin`: the saved memory and the rest of the PC's state, with the Bochs BIOS and the LGPL VGABIOS.

What is on the disk and in the memory comes unchanged from Ubuntu 24.04 (noble), apart from removed debug data and unused files:

- Linux 6.8.0-31, GNU GPL 2: https://launchpad.net/ubuntu/+source/linux/6.8.0-31.31
- Wine 9.0, GNU LGPL 2.1 or later: https://launchpad.net/ubuntu/+source/wine and https://gitlab.winehq.org/wine/wine
- BusyBox, GNU GPL 2: https://launchpad.net/ubuntu/+source/busybox
- X.Org server and libraries (MIT style), GNU C Library (LGPL 2.1 or later), FreeType, Liberation fonts (OFL) and the other small libraries they need. All sources: https://packages.ubuntu.com/source/noble/

`source/` has everything made here: the helper inside the PC (`agent.c`), the one inside Windows (`helper.c`), the changes to Bochs, and the scripts that build the disk and take the snapshot.
