set -e; cd $S; rm -rf r; mkdir -p r/{bin,dev,proc,sys,tmp,run/user/0,files,root,etc,var/lib/xkb,var/log,usr/lib/x86_64-linux-gnu/wine,usr/bin,usr/share,usr/lib/xorg/modules/{drivers,input}}; ln -s usr/lib r/lib; ln -s usr/lib64 r/lib64; mkdir -p r/usr/lib64
W=usr/lib/x86_64-linux-gnu/wine; cp -a slim/$W/x86_64-windows slim/$W/x86_64-unix r/$W/; (cd r/$W/x86_64-windows; rm -f d3dx9_* d3dx10* d3dx11* d3dcompiler_3* d3dcompiler_4[0-6]* xactengine* x3daudio* xaudio2_[0-6]* xapofx* dmsynth* dmime* dmusic* dmstyle* dmloader* dmscript* dmband* dmcompos* dswave* msvc[pr]7* msvcp60* msvcrtd* crtdll* wineps* winhlp32* oleview* wmphoto* mf.dll mfplat* mfmediaengine* mfreadwrite* mfsrcsnk* l3codeca* mp3dmod* quartz* evr.dll qcap* sapi* dplay* dpnet* winefile* ieframe* winemine* wmp.dll wmadmod* wmvcore* colorcnv* msmpeg2vdec* hhctrl* vulkan-1* winevulkan* opencl* d3d12* dxdiag* dxdiagn* qasf* qedit* amstream* devenum* gphoto2* sane* twain* winebth* hh.exe ntoskrnl.test wuapi* xinput9* inetcpl* view.exe progman* mshtml.tlb light.msstyles winegstreamer.dll mshtml.dll *test*.exe)
cp -L $(find root -name zlib1.dll -size +10k | grep x86_64 | head -1) r/$W/x86_64-windows/; x86_64-w64-mingw32-strip --strip-debug r/$W/x86_64-windows/zlib1.dll; cp -L root/usr/lib/x86_64-linux-gnu/libgcc_s.so.1 r/usr/lib/x86_64-linux-gnu/
(cd r/$W/x86_64-unix; rm -f winegstreamer.so wineps.so winescard.so wineusb.so winevulkan.so opencl.so sane.so gphoto2.so ctapi32.so winepulse.so winealsa.so wineoss.so winebth.so netapi32.so dwmapi.so winspool.so odbc32.so)
mkdir -p r/usr/lib/wine; cp slim/usr/lib/wine/wine64 slim/usr/lib/wine/wineserver64 r/usr/lib/wine/; ln -s ../lib/wine/wine64 ../lib/wine/wineserver64 r/usr/bin/; cp slim/usr/lib/xorg/Xorg slim/usr/bin/xkbcomp r/usr/bin/; cp slim/bin/busybox r/bin/ 2>/dev/null || cp slim/usr/bin/busybox r/bin/; for m in drivers/fbdev_drv.so input/evdev_drv.so libfbdevhw.so libshadow.so libshadowfb.so libfb.so; do [ -e slim/usr/lib/xorg/modules/$m ] && cp slim/usr/lib/xorg/modules/$m r/usr/lib/xorg/modules/$m; done
for l in $(chroot slim sh -c "for f in /usr/lib/wine/wine64 /usr/lib/wine/wineserver64 /usr/lib/xorg/Xorg /usr/bin/xkbcomp /usr/lib/xorg/modules/drivers/fbdev_drv.so /usr/lib/xorg/modules/input/evdev_drv.so /$W/x86_64-unix/ntdll.so /$W/x86_64-unix/win32u.so /$W/x86_64-unix/winex11.so /$W/x86_64-unix/ws2_32.so /$W/x86_64-unix/secur32.so; do ldd \$f; done; ls /usr/lib/x86_64-linux-gnu/libfreetype.so.6 /usr/lib/x86_64-linux-gnu/libXrender.so.1 /usr/lib/x86_64-linux-gnu/libXcursor.so.1 /usr/lib/x86_64-linux-gnu/libXi.so.6 /usr/lib/x86_64-linux-gnu/libXfixes.so.3 /usr/lib/x86_64-linux-gnu/libfontconfig.so.1 /usr/lib/x86_64-linux-gnu/libXrandr.so.2 /usr/lib/x86_64-linux-gnu/libXcomposite.so.1 /usr/lib/x86_64-linux-gnu/libXinerama.so.1" 2>/dev/null | grep -o "/[^ ]*" | sort -u); do mkdir -p r$(dirname $l | sed 's#^/lib#/usr/lib#'); cp -L slim$l r$(echo $l | sed 's#^/lib#/usr/lib#') 2>/dev/null || true; done
for l in $(chroot slim sh -c "ldd /usr/lib/x86_64-linux-gnu/libfreetype.so.6 /usr/lib/x86_64-linux-gnu/libXcursor.so.1 /usr/lib/x86_64-linux-gnu/libXi.so.6 /usr/lib/x86_64-linux-gnu/libfontconfig.so.1 /usr/lib/x86_64-linux-gnu/libXrandr.so.2" | grep -o "=> /[^ ]*" | cut -c4- | sort -u); do cp -L slim$l r$(echo $l | sed 's#^/lib#/usr/lib#'); done
cp -a slim/usr/share/X11 r/usr/share/; cp -a slim/usr/share/wine r/usr/share/; mkdir -p r/usr/share/fonts; cp -a slim/usr/share/fonts/. r/usr/share/fonts/ 2>/dev/null || true; rm -rf r/usr/share/fonts/truetype/dejavu r/usr/share/X11/locale/{iso*,zh*,ja*,ko*,th*}
echo 'root:x:0:0:root:/root:/bin/sh' > r/etc/passwd; echo 'root:x:0:' > r/etc/group; cp agent r/bin/agent
mkdir -p r/etc/X11; mkdir -p r/etc/fonts; cp fonts.conf r/etc/fonts/; cat > r/etc/X11/xorg.conf <<'X'
Section "ServerFlags"
 Option "AutoAddDevices" "false"
 Option "BlankTime" "0"
 Option "DontVTSwitch" "true"
EndSection
Section "Device"
 Identifier "d"
 Driver "fbdev"
 Option "ShadowFB" "true"
EndSection
Section "InputDevice"
 Identifier "k"
 Driver "evdev"
 Option "Device" "/dev/input/key"
EndSection
Section "InputDevice"
 Identifier "m"
 Driver "evdev"
 Option "Device" "/dev/input/mouse"
 Option "AccelerationProfile" "-1"
 Option "AccelerationScheme" "none"
EndSection
Section "ServerLayout"
 Identifier "l"
 InputDevice "k" "CoreKeyboard"
 InputDevice "m" "CorePointer"
EndSection
X
chroot slim busybox --list >/dev/null
cat > r/init.sh <<'X'
#!/bin/busybox sh
export PATH=/usr/lib/wine:/bin:/usr/bin HOME=/root DISPLAY=:0 WINEDEBUG=${DBG:--all} WINEPREFIX=/wine USER=root LANG=C.UTF-8 WINEDLLOVERRIDES="mscoree,mshtml=" WINESERVER=/usr/lib/wine/wineserver64
B=/bin/busybox; $B mount -t proc p /proc; $B mount -t sysfs s /sys; $B mount -t devtmpfs d /dev; $B mkdir -p /dev/pts /dev/shm; $B mount -t tmpfs t /dev/shm; exec >/dev/ttyS0 2>&1
for e in /sys/class/input/event*; do n=$($B cat $e/device/name); case "$n" in *eyboard*) $B ln -s /dev/input/$($B basename $e) /dev/input/key;; *ouse*) $B ln -s /dev/input/$($B basename $e) /dev/input/mouse;; esac; done
$B ls -l /dev/input /dev/fb0; $B hostname pc; $B ip link set lo up
Xorg :0 -config /etc/X11/xorg.conf -nolisten tcp -noreset -logfile /tmp/x.log vt1 >/tmp/x.out 2>&1 &
while ! [ -S /tmp/.X11-unix/X0 ]; do $B sleep 1; if ! $B kill -0 $!; then $B cat /tmp/x.log; break; fi; done; echo "X is up"
wineserver64 -p; w() { n=0; while ! [ -e $1 ] && [ $n -lt 120 ]; do $B sleep 1; n=$((n+1)); done; }
wine64 explorer /desktop=testos,1024x768 'C:\sic\helper.exe' & w /wine/drive_c/sic/ready; echo "desktop"; $B sleep 8; $B echo 3 > /proc/sys/vm/drop_caches
cd /wine/drive_c/sic; go() { printf "$1" > /tmp/g; $B mv /tmp/g go; $B sleep 14; $B cat wins; printf 'bye' > /tmp/g; $B mv /tmp/g go; w /wine/drive_c/sic/ended; $B cat ended; $B rm -f ended; }
go 'win\nC:\\\nnotepad\n'; go 'con\nC:\\\nwhoami.exe\n'; $B rm -f wins go paper; cd /; $B sleep 6
$B ps | $B grep -v "\["; $B free -m; agent zero; agent zero; $B sync; echo WEBREADY; $B sleep 1; exec agent
X
mkdir -p r/wine/drive_c/windows/system32; for z in $(find root/usr/x86_64-w64-mingw32 root/usr/lib/gcc/x86_64-w64-mingw32 -name "*.dll" 2>/dev/null); do x86_64-w64-mingw32-strip --strip-debug -o r/wine/drive_c/windows/system32/$(basename $z) $z; done
ln -sf busybox r/bin/sh; mkdir -p r/wine/drive_c/sic; cp helper64.exe r/wine/drive_c/sic/helper.exe; cp stub64.exe r/wine/drive_c/sic/open.exe; chmod +x r/init.sh
