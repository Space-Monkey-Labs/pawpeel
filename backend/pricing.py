"""Server-authoritative sheet catalog (sheets-v2). All money is calculated in cents."""

CATALOG_VERSION = 'sheets-v2'
SIZES = {'small': (2, 20), 'medium': (3, 9), 'large': (4, 4)}
BUNDLES = {1: 1699, 2: 2499, 4: 3699}
DIGITAL_PACK_CENTS = 399
PROMOS = {'SAVE15': 15, 'INFLUENCER15': 15, 'WELCOME15': 15, 'PAW15': 15, 'IG15': 15}


def quote_order(items, promo_code='', digital_pack=False):
    if not isinstance(items, list) or not (1 <= len(items) <= 2):
        raise ValueError('Choose one or two sticker sizes per pack.')

    normalized_items = []
    total_sheets = 0
    total_stickers = 0

    for item in items:
        if not isinstance(item, dict):
            raise ValueError('Invalid sheet selection.')
        size, sheets = item.get('size'), item.get('quantity')
        if not isinstance(size, str) or size not in SIZES or type(sheets) is not int or sheets < 1:
            raise ValueError('Choose 2, 3, or 4-inch stickers with valid sheet quantities.')
        inches, per_sheet = SIZES[size]
        total_sheets += sheets
        total_stickers += sheets * per_sheet
        normalized_items.append({
            'size': size,
            'quantity': sheets,
            'unit': 'sheet',
            'stickerSizeInches': inches,
            'stickersPerSheet': per_sheet,
            'stickerCount': sheets * per_sheet,
        })

    if total_sheets not in BUNDLES:
        raise ValueError('Total sheets must be 1, 2, or 4.')

    code = (promo_code or '').strip().upper()
    if code and code not in PROMOS:
        raise ValueError('This promo code is not available.')

    subtotal = BUNDLES[total_sheets]
    discount = (subtotal * PROMOS.get(code, 0) + 50) // 100
    digital_cents = DIGITAL_PACK_CENTS if digital_pack else 0
    shipping = 0  # Free U.S. shipping on every order

    return {
        'catalogVersion': CATALOG_VERSION,
        'items': normalized_items,
        'sheetCount': total_sheets,
        'stickerCount': total_stickers,
        'digitalPack': bool(digital_pack),
        'digitalPackCents': digital_cents,
        'subtotalCents': subtotal,
        'discountCents': discount,
        'shippingCents': shipping,
        'totalCents': subtotal - discount + digital_cents + shipping,
    }


def describe_item(item):
    if item.get('unit') == 'sheet':
        return f"{item['quantity']} sheet(s), {item['stickerSizeInches']}-inch, {item['stickerCount']} stickers"
    return f"{item.get('quantity', 1)}x {item.get('size', 'medium')} sticker"
