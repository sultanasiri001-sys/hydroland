/** Synthetic commerce/finance views for native screenshots, never imported by product code. */
export function createNativeCommerceFixture({accountId, issuer, stamp}) {
  const center = {id: 'native-finance-center', organizationId: issuer.organizationId, organizationName: issuer.displayName, name: 'QA · مالية مركز اصطناعية'};
  const product = {id: 'native-goods', kind: 'GOODS', nameAr: 'QA · قطعة معدات اصطناعية', description: 'Synthetic UI fixture · لا يوجد مخزون أو بيع فعلي', sku: 'QA-GOODS', priceMinor: 8500, currency: 'SAR', stockQuantity: 6, organization: {displayName: issuer.displayName}};
  const publicViews = {'/store/products': [product], '/store/rental-offers': [], '/store/storefronts': []};
  const order = {id: 'native-unified-order', requestId: '10000000-0000-4000-8000-000000000070', createdAt: stamp, currency: 'SAR', totalMinor: 8500, paymentMode: 'PER_SOURCE', financialActionExecuted: false, paidMinor: 0, remainingMinor: 8500, refundedMinor: 0, netCollectedMinor: 0, lines: [{id: 'native-unified-line', kind: 'GOODS', sourceType: 'STORE_ORDER', sourceId: 'native-goods-order', organizationId: issuer.organizationId, title: product.nameAr, amountMinor: 8500, currency: 'SAR', status: 'CREATED', paymentStatus: 'NOT_STARTED', sourceReviewRequired: true, actions: {}}]};
  const privateViews = {
    '/store/unified-orders': [order], '/store/unified-orders/native-unified-order': order, '/store/preferences/mine': [], '/store/orders/mine': [],
    '/rewards/mine': {points: 0}, '/rewards/mine/entries': [], '/trips/equipment-rentals/mine': [],
    '/finance/mine/centers': [center], '/finance/mine/shift-close-centers': [], '/finance/mine/period-close-centers': [],
    '/finance/centers/native-finance-center/workspace': {centerOrgUnitId: center.id, shift: {id: 'native-finance-shift', accountantId: accountId, status: 'OPEN', openedAt: stamp, openingBalanceMinor: 75000, currency: 'SAR'}, totals: {expectedCashMinor: 75000}, entries: [], receivers: [], handovers: []},
    '/finance/centers/native-finance-center/settlement-imports': [],
  };
  return {publicViews, privateViews};
}
