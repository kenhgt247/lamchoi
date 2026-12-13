# Dữ liệu thử cho ảnh chụp (chỉ dùng trên máy chạy thử, không đụng dữ liệu thật)
import sqlite3, datetime, time, sys
c = sqlite3.connect(sys.argv[1])
day = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)).strftime('%Y-%m-%d')
ids = {s: i for s, i in c.execute("select slug,id from projects")}
plays = {'hung-li-xi': 40, 'ran-san-li-xi': 33, 'do-vui-tet': 25, 'lat-the-tet': 20, 'ban-phao-hoa': 15,
         'de-nhay-xuan': 12, 'goi-banh-chung': 9, 'rut-que-dau-nam': 6, 'hai-loc-dau-xuan': 3}
for s, n in plays.items():
    c.execute("insert or replace into plays_daily(project_id,day,n) values(?,?,?)", (ids[s], day, n))
    c.execute("update projects set plays=? where slug=?", (n, s))
c.execute("update projects set cover_key=NULL where slug in ('goi-banh-chung','rut-que-dau-nam','hai-loc-dau-xuan')")
t = int(time.time() * 1000)
for k, s in enumerate(ids):
    c.execute("update projects set created_at=? where slug=?", (t - k * 3600_000, s))
desc = """Hứng thật nhiều bao lì xì rơi xuống trước khi hết giờ!

**Cách chơi:**
- Kéo ngang (điện thoại) hoặc dùng phím ← → (máy tính) để di chuyển
- Bao **đỏ** +10 điểm, bao **vàng** +50 điểm
- Tránh *pháo nổ*, chạm vào là mất 1 mạng

**Mẹo:** gom combo liên tiếp để được nhân đôi điểm.

<script>alert('thử chèn mã độc')</script>"""
c.execute("update projects set description=? where slug in ('hung-li-xi','goi-banh-chung')", (desc,))
c.commit()
print('seeded', len(ids))
