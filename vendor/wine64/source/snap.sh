cd $S; Z=19 bash pack.sh 2>&1 | tail -2; python3 -c "open('job.img','wb').truncate(288<<20)"; rm -rf run1/snap; rm -f *.lock; bash boot.sh 300 snap "" 4; cp disk.sq diskfinal.sq; echo SNAPDONE
