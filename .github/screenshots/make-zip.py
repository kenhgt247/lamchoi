# Tạo game thử ~90 MB (file .zip), bên trong có file dữ liệu 120 MB
import zipfile, os, sys
html = open(os.path.join(os.path.dirname(__file__), 'game-lon.html'), 'rb').read()
with zipfile.ZipFile(sys.argv[1], 'w') as z:
    z.writestr('game-lon/index.html', html, zipfile.ZIP_DEFLATED)
    z.writestr('game-lon/assets/nhac.mp3', os.urandom(30 * 1024 * 1024), zipfile.ZIP_STORED)
    blk = os.urandom(1024 * 1024)
    z.writestr('game-lon/Build/game.data', (blk + b'\0' * 1024 * 1024) * 60, zipfile.ZIP_DEFLATED)
print(os.path.getsize(sys.argv[1]) // 1048576, 'MB')
