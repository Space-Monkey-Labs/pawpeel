"""Server-authoritative sheet catalog. All money is calculated in cents."""
CATALOG_VERSION = 'sheets-v1'
SIZES = {'small': (2, 20), 'medium': (3, 9), 'large': (4, 4)}
BUNDLES = {1: 1499, 3: 2999, 5: 4499}
PROMOS = {'SAVE15': 15, 'INFLUENCER15': 15, 'WELCOME15': 15, 'PAW15': 15, 'IG15': 15}

def quote_order(items, promo_code=''):
    if not isinstance(items, list) or len(items) != 1:
        raise ValueError('Choose one sticker size per order.')
    item = items[0]
    if not isinstance(item, dict):
        raise ValueError('Invalid sheet selection.')
    size, sheets = item.get('size'), item.get('quantity')
    if not isinstance(size, str) or size not in SIZES or type(sheets) is not int or sheets not in BUNDLES:
        raise ValueError('Choose 2, 3, or 4-inch stickers and 1, 3, or 5 sheets.')
    code = (promo_code or '').strip().upper()
    if code and code not in PROMOS:
        raise ValueError('This promo code is not available.')
    inches, per_sheet = SIZES[size]
    subtotal = BUNDLES[sheets]
    discount = (subtotal * PROMOS.get(code, 0) + 50) // 100
    shipping = 0 if sheets >= 3 else 299
    return {
        'catalogVersion': CATALOG_VERSION,
        'items': [{'size': size, 'quantity': sheets, 'unit': 'sheet',
                   'stickerSizeInches': inches, 'stickersPerSheet': per_sheet,
                   'stickerCount': sheets * per_sheet}],
        'sheetCount': sheets, 'stickerCount': sheets * per_sheet,
        'subtotalCents': subtotal, 'discountCents': discount,
        'shippingCents': shipping, 'totalCents': subtotal - discount + shipping,
    }

def describe_item(item):
    if item.get('unit') == 'sheet':
        return f"{item['quantity']} sheet(s), {item['stickerSizeInches']}-inch, {item['stickerCount']} stickers"
    return f"{item.get('quantity', 1)}x {item.get('size', 'medium')} sticker"
