import json,os,struct,sys
S,to=sys.argv[1:3]; out=[]; b=b''
for d,p in [(S+'/run1/snap/','/snap/'),(S+'/run1/','/')]:
    for f in sorted(os.listdir(d)):
        if p=='/' and 'BIOS' not in f or f=='memory.ram' or f.endswith('.image'): continue
        x=open(d+f,'rb').read()
        if f=='config': x=x.replace(b'path="job.img", mode=flat, cylinders=0',b'path="job.img", mode=flat, cylinders=585')
        if f.startswith('vga.vgacore'): f+='.zst'; x=os.popen('zstd -q -19 -c '+d+f[:-4]).buffer.read() if False else __import__('subprocess').check_output(['zstd','-q','-19','-c',d+f[:-4]])
        out.append([p+f,len(b),len(x)]); b+=x
h=json.dumps(out).encode(); open(to,'wb').write(struct.pack('<I',len(h))+h+b); print(len(b),len(out))
