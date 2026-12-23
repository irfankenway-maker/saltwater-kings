# Puts several pictures from shots/ on one sheet: python3 scripts/sheet.py out name name ...
import sys
from PIL import Image
w = 900; ims = [Image.open(f'shots/{n}.png').convert('RGB') for n in sys.argv[2:]]; ims = [i.resize((w, int(i.height * w / i.width)), Image.LANCZOS) for i in ims]; h = max(i.height for i in ims); S = Image.new('RGB', (2 * w + 10, (len(ims) + 1) // 2 * (h + 10)))
for k, i in enumerate(ims): S.paste(i, (k % 2 * (w + 10), k // 2 * (h + 10)))
S.save(f'shots/{sys.argv[1]}.png')
