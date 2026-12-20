S=${TMPDIR:-/tmp}/courier-test; mkdir -p $S
P=$(ss -ltnp | grep ':3417' | sed -E 's/.*pid=([0-9]+).*/\1/'); [ -n "$P" ] && kill $P; sleep 1
rm -f $S/test.sqlite
cd /home/adam/Documents/projects/iw-lab
(PORT=3417 DB_FILE=$S/test.sqlite nohup node backend/dist/main.js > $S/be.log 2>&1 &)
sleep 3; curl -s localhost:3417/api/scenario | head -c 80
