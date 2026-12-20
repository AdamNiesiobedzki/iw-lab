B=http://localhost:3417/api
OK='{"addresses":[{"id":1,"x":3,"y":4}],"parcels":[{"id":1,"addressId":1,"premium":20}],"params":{"fuelPrice":6.5,"consumption":8,"workHours":8,"capacity":10,"speed":50,"deliveryMinutes":5},"algorithm":"greedy"}'
echo "== API-01 empty"; curl -s -w ' [%{http_code}]\n' $B/scenario
echo "== PUT"; curl -s -w ' [%{http_code}]\n' -X PUT $B/scenario -H 'content-type: application/json' -d "$OK"
curl -s -w ' [%{http_code}]\n' $B/scenario
echo "== API-02"
t(){ echo "-- $1"; curl -s -w ' [%{http_code}]\n' -X PUT $B/scenario -H 'content-type: application/json' -d "$2"; }
t premium-1 "${OK/\"premium\":20/\"premium\":-1}"
t 0,0 "${OK/\"x\":3,\"y\":4/\"x\":0,\"y\":0}"
t x2.5 "${OK/\"x\":3/\"x\":2.5}"
t addr9 "${OK/\"addressId\":1/\"addressId\":9}"
t dup '{"addresses":[{"id":1,"x":3,"y":4},{"id":1,"x":5,"y":4}],"parcels":[{"id":1,"addressId":1,"premium":20}],"params":{"fuelPrice":6.5,"consumption":8,"workHours":8,"capacity":10,"speed":50,"deliveryMinutes":5},"algorithm":"greedy"}'
t cap0 "${OK/\"capacity\":10/\"capacity\":0}"
t wh25 "${OK/\"workHours\":8/\"workHours\":25}"
t algfoo "${OK/\"greedy\"/\"foo\"}"
t extra "${OK/\"algorithm\"/\"extra\":1,\"algorithm\"}"
t x100001 "${OK/\"x\":3/\"x\":100001}"
echo "-- GET after"; curl -s $B/scenario; echo
echo "== API-03"; curl -s -w ' [%{http_code}]\n' -X POST $B/simulate -H 'content-type: application/json' -d "$OK"
echo "-- all"; curl -s -X POST $B/simulate -H 'content-type: application/json' -d "${OK/\"greedy\"/\"all\"}" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(len(d["results"]),d["bestIndex"],d["skippedAlgorithms"],[r["algorithm"] for r in d["results"]])'
echo "== API-04"
curl -s -w ' [%{http_code}]\n' -X POST $B/simulate -H 'content-type: application/json' -d "${OK/\"parcels\":[{\"id\":1,\"addressId\":1,\"premium\":20}]/\"parcels\":[]}"
PCS=$(for i in $(seq 1 13); do printf '{"id":%d,"addressId":1,"premium":20},' $i; done | sed 's/,$//')
BODY="{\"addresses\":[{\"id\":1,\"x\":3,\"y\":4}],\"parcels\":[$PCS],\"params\":{\"fuelPrice\":6.5,\"consumption\":8,\"workHours\":8,\"capacity\":10,\"speed\":50,\"deliveryMinutes\":5},\"algorithm\":\"exact\"}"
curl -s -w ' [%{http_code}]\n' -X POST $B/simulate -H 'content-type: application/json' -d "$BODY"
curl -s -w ' [%{http_code}]\n' -X POST $B/simulate -H 'content-type: application/json' -d "${BODY/exact/all}" | python3 -c 'import sys,json;t=sys.stdin.read();print(t[-8:]);d=json.loads(t[:t.rfind(" [")]);print(len(d["results"]),d["skippedAlgorithms"])'
echo "== API-05"; curl -s $B/simulations | head -c 600; echo; curl -s $B/limits; echo
