"""Google Play mağaza görsellerini (telefon ekran görüntüleri + öne çıkan görsel) yükler.

Kullanım: PLAY_SERVICE_ACCOUNT_JSON ortam değişkeninde hizmet hesabı anahtarı (JSON) olmalı.
    python tools/play_listing_images.py --package com.olcudefteri.app --lang tr-TR [--dry-run]
Seçilen dildeki mevcut telefon ekran görüntülerini siler, docs/magaza/telefon/*.png dosyalarını
sırayla yükler, öne çıkan görseli değiştirir ve düzenlemeyi tek seferde yayımlar (commit).
"""
import argparse, glob, json, os, sys
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

ap = argparse.ArgumentParser()
ap.add_argument('--package', default='com.olcudefteri.app')
ap.add_argument('--lang', default='tr-TR')
ap.add_argument('--dir', default='docs/magaza')
ap.add_argument('--dry-run', action='store_true')
args = ap.parse_args()

shots = sorted(glob.glob(os.path.join(args.dir, 'telefon', '*.png')))
feature = os.path.join(args.dir, 'one-cikan-gorsel.png')
if not 2 <= len(shots) <= 8:
    sys.exit(f'Telefon ekran görüntüsü sayısı 2-8 olmalı, bulunan: {len(shots)}')
print('Yüklenecek:', *shots, feature, sep='\n  ')

info = json.loads(os.environ['PLAY_SERVICE_ACCOUNT_JSON'])
creds = service_account.Credentials.from_service_account_info(
    info, scopes=['https://www.googleapis.com/auth/androidpublisher'])
api = build('androidpublisher', 'v3', credentials=creds, cache_discovery=False)
edits = api.edits()
edit_id = edits.insert(packageName=args.package, body={}).execute()['id']
img = edits.images()
try:
    img.deleteall(packageName=args.package, editId=edit_id, language=args.lang, imageType='phoneScreenshots').execute()
    for f in shots:
        img.upload(packageName=args.package, editId=edit_id, language=args.lang, imageType='phoneScreenshots',
                   media_body=MediaFileUpload(f, mimetype='image/png')).execute()
        print('✓', os.path.basename(f))
    if os.path.exists(feature):
        img.deleteall(packageName=args.package, editId=edit_id, language=args.lang, imageType='featureGraphic').execute()
        img.upload(packageName=args.package, editId=edit_id, language=args.lang, imageType='featureGraphic',
                   media_body=MediaFileUpload(feature, mimetype='image/png')).execute()
        print('✓ öne çıkan görsel')
    if args.dry_run:
        edits.validate(packageName=args.package, editId=edit_id).execute()
        edits.delete(packageName=args.package, editId=edit_id).execute()
        print('Deneme: doğrulandı, yayımlanmadı.')
    else:
        edits.commit(packageName=args.package, editId=edit_id).execute()
        print('Mağaza görselleri yayımlandı.')
except Exception:
    try: edits.delete(packageName=args.package, editId=edit_id).execute()
    except Exception: pass
    raise
