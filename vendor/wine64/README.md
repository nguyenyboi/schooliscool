Runs 64-bit Windows programs in the browser for Test OS (js/osexe.js).

It is a whole small 64-bit PC (384 MB of memory, 1024x768 screen, no sound, no 3D, no internet), saved at the moment its desktop was ready, so it never has to start up. The program goes in on a second disk with a copy of the C: drive of Test OS. The list of its windows, and everything it changes or deletes, comes back the same way.

- `frame.html`: the sealed, hidden page that passes messages on. `worker.js`: runs the PC next to the page. `open.exe`: stands in for the apps of Test OS. All made for this site.
- `pc.js`, `pc.wasm`: Bochs 3.0, GNU LGPL 2.1 or later, changed a little and built with Emscripten. Source: https://sourceforge.net/projects/bochs/files/bochs/3.0/ plus `source/bochs.patch` and `source/web.cc`. It includes the unpacker from Zstandard 1.5.7 (BSD license, https://github.com/facebook/zstd).
- `disk.bin`: the PC's disk (squashfs, packed with Zstandard). `memory.bin`, `state.bin`: the saved memory and the rest of the PC's state, with the Bochs BIOS and the LGPL VGABIOS.

What is on the disk and in the memory comes unchanged from Ubuntu 24.04 (noble), apart from removed debug data and unused files:

- Linux 6.8.0-31, GNU GPL 2: https://launchpad.net/ubuntu/+source/linux/6.8.0-31.31
- Wine 9.0, GNU LGPL 2.1 or later: https://launchpad.net/ubuntu/+source/wine and https://gitlab.winehq.org/wine/wine
- BusyBox, GNU GPL 2: https://launchpad.net/ubuntu/+source/busybox
- X.Org server and libraries (MIT style), GNU C Library (LGPL 2.1 or later), FreeType, Liberation fonts (OFL) and the other small libraries they need. All sources: https://packages.ubuntu.com/source/noble/

`source/` has everything made here: the helper inside the PC (`agent.c`), the ones inside Windows (`helper.c`, `stub.c`), the changes to Bochs, and the scripts that build the disk and take the snapshot.
