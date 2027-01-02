cd $S/run1; rm -f serial.txt screen.ppm; WEB_SECS=$1 WEB_SAVE=$2 timeout $(( $1 + 30 )) ../nat/src/bochs -q -f rc $3 >out.txt 2>err.txt; grep -v instr err.txt | tail -6; grep instr err.txt | awk 'NR%4==0' ; tail -${4:-20} serial.txt; grep -i "panic" log.txt | tail -5; python3 -c "
from PIL import Image;Image.open('screen.ppm').save('../s.png')"
