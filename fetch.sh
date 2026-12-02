set -e
curl -fsSL -o a_10_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/19.mp3"
curl -fsSL -o a_11_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/20.mp3"
curl -fsSL -o a_12_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/21.mp3"
curl -fsSL -o a_13_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/22.mp3"
curl -fsSL -o a_13_4.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/25.mp3"
curl -fsSL -o a_18_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/27.mp3"
curl -fsSL -o a_19_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/33.mp3"
curl -fsSL -o a_19_2.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/34.mp3"
curl -fsSL -o a_20_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/38.mp3"
curl -fsSL -o a_20_2.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/39.mp3"
curl -fsSL -o a_21_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/41.mp3"
curl -fsSL -o a_21_6.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/46.mp3"
curl -fsSL -o a_22_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/48.mp3"
curl -fsSL -o a_24_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/52.mp3"
curl -fsSL -o a_25_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/53.mp3"
curl -fsSL -o a_26_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/55.mp3"
curl -fsSL -o a_26_3.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/57.mp3"
curl -fsSL -o a_27_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/66.mp3"
curl -fsSL -o a_27_4.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/69.mp3"
curl -fsSL -o a_27_6.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/71.mp3"
curl -fsSL -o a_6_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/12.mp3"
curl -fsSL -o a_7_1.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/13.mp3"
curl -fsSL -o a_7_2.mp3 "https://raw.githubusercontent.com/rn0x/Adhkar-json/main/audio/14.mp3"
curl -fsSL -o f_NotoNaskhArabic-Regular.ttf "https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoNaskhArabic/full/ttf/NotoNaskhArabic-Regular.ttf"
curl -fsSL -o f_NotoNaskhArabic-Bold.ttf "https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoNaskhArabic/full/ttf/NotoNaskhArabic-Bold.ttf"
base64 -d icon512.b64 > i_icon-512.png
base64 -d maskable.b64 > i_maskable-512.png
pip install -q pillow
python3 - <<'PY'
from PIL import Image
im=Image.open('i_icon-512.png').convert('RGBA')
im.resize((192,192),Image.LANCZOS).save('i_icon-192.png')
im.resize((180,180),Image.LANCZOS).save('i_apple-touch-icon.png')
PY
