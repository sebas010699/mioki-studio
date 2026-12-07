const INVENTORY_SHEET = 'Inventario'
const ORDERS_SHEET = 'Pedidos'
const SUMMARY_SHEET = 'Resumen'
const MONTHLY_SHEET = 'Ventas por mes'
const COST_HISTORY_SHEET = 'Historial de costos'
const PAGE_SIZE = 1000

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Juli y Sebas')
    .addItem('Actualizar todo y activar sincronización automática', 'activateAutomaticSync')
    .addToUi()
}

function setupInventory() {
  const properties = PropertiesService.getScriptProperties()
  const config = getConfig_()
  const password = properties.getProperty('ADMIN_PASSWORD')
  if (!password) {
    throw new Error('Configura ADMIN_PASSWORD en las propiedades del proyecto antes de continuar.')
  }

  const session = signIn_(config, password)
  properties.setProperty('SUPABASE_REFRESH_TOKEN', session.refresh_token)

  const spreadsheet = SpreadsheetApp.getActive()
  writeInventory_(spreadsheet, fetchProducts_(config, session.access_token))
  refreshOrders_(spreadsheet, config, session.access_token)
  installInventoryTrigger_()
  properties.deleteProperty('ADMIN_PASSWORD')

  SpreadsheetApp.getUi().alert(
    'Conexión lista. Inventario y pedidos se actualizan automáticamente; Stock y Precio venta se sincronizan con la tienda. Precio compra permanece privado en esta hoja.',
  )
}

function activateAutomaticSync() {
  installInventoryTrigger_()
  const updated = refreshStoreData_()
  SpreadsheetApp.getActive().toast(
    updated
      ? 'Inventario, pedidos y resumen actualizados. La sincronización automática quedó activa.'
      : 'La sincronización automática quedó activa. Ya hay otra actualización en curso; los datos se actualizarán en el próximo ciclo.',
    'Juli y Sebas',
    10,
  )
}

function refreshInventoryFromStore() {
  const ui = SpreadsheetApp.getUi()
  const answer = ui.alert(
    'Actualizar inventario',
    'Esto reemplazará la hoja Inventario con las existencias actuales de la tienda. ¿Continuar?',
    ui.ButtonSet.YES_NO,
  )
  if (answer !== ui.Button.YES) return

  const config = getConfig_()
  const token = getAccessToken_(config)
  const spreadsheet = SpreadsheetApp.getActive()
  writeInventory_(spreadsheet, fetchProducts_(config, token))
  updateSummaryMetrics_(spreadsheet)
}

function refreshInventoryFromStoreAutomatically() {
  const lock = LockService.getDocumentLock()
  lock.waitLock(10000)
  try {
    refreshInventoryFromStoreAutomatically_()
  } finally {
    lock.releaseLock()
  }
}

function refreshInventoryFromStoreAutomatically_() {
  const config = getConfig_()
  const products = fetchProducts_(config, getAccessToken_(config))
  const spreadsheet = SpreadsheetApp.getActive()
  const sheet = spreadsheet.getSheetByName(INVENTORY_SHEET)
  if (!sheet) throw new Error('No se encontró la hoja Inventario.')

  const lastRow = sheet.getLastRow()
  const existingRows = lastRow > 1
    ? readSheetRange_(sheet.getRange(2, 1, lastRow - 1, 13))
    : []
  const header = lastRow > 0 ? readSheetRange_(sheet.getRange(1, 1, 1, 9))[0] : []
  const isCurrentLayout = header[4] === 'Precio compra (COP)'
  const existingById = getInventoryStateById_(sheet, existingRows)
  const currentRows = products.map((product) => {
    const existing = existingById.get(product.id)
    const pendingStock = existing && existing.stock !== existing.stockBaseline
    const pendingPrice = existing && existing.salePrice !== existing.salePriceBaseline
    const salePrice = pendingPrice ? existing.salePrice : product.price_in_pesos
    const purchaseCost = existing ? existing.purchaseCost : ''

    return [
      product.id,
      product.name,
      pendingStock ? existing.stock : product.stock,
      salePrice,
      purchaseCost,
      purchaseCost !== '' && purchaseCost !== null ? salePrice - Number(purchaseCost) : '',
      purchaseCost !== '' && purchaseCost !== null && salePrice > 0
        ? (salePrice - Number(purchaseCost)) / salePrice
        : '',
      product.category,
      product.metal,
      product.active,
      pendingStock ? existing.stockBaseline : product.stock,
      pendingPrice ? existing.salePriceBaseline : product.price_in_pesos,
      existing ? existing.costEffectiveAt : '',
    ]
  })

  if (currentRows.length > 0) {
    if (!isCurrentLayout) writeSheetRange_(sheet.getRange(1, 1, 1, 13), [inventoryHeaders_()])
    writeSheetRange_(sheet.getRange(2, 1, currentRows.length, 13), currentRows)
    syncInventoryRows_(sheet, 2, currentRows, config)
    if (!isCurrentLayout) styleInventory_(sheet, currentRows.length)
  }
  sheet.hideColumns(11, 3)
}

function refreshOrdersAndDashboard() {
  const lock = LockService.getDocumentLock()
  lock.waitLock(10000)
  try {
    const config = getConfig_()
    const token = getAccessToken_(config)
    refreshOrders_(SpreadsheetApp.getActive(), config, token)
  } finally {
    lock.releaseLock()
  }
}

function refreshStoreDataAutomatically() {
  refreshStoreData_()
}

function refreshStoreData_() {
  const lock = LockService.getDocumentLock()
  if (!lock.tryLock(1000)) return false
  try {
    refreshInventoryFromStoreAutomatically_()
    const config = getConfig_()
    refreshOrders_(SpreadsheetApp.getActive(), config, getAccessToken_(config), false)
    return true
  } finally {
    lock.releaseLock()
  }
}

function formatCurrentInventory() {
  const spreadsheet = SpreadsheetApp.getActive()
  const sheet = spreadsheet.getSheetByName(INVENTORY_SHEET)
  if (!sheet) throw new Error('No se encontró la hoja Inventario.')

  styleInventory_(sheet, Math.max(0, sheet.getLastRow() - 1))
  updateSummaryMetrics_(spreadsheet)
  spreadsheet.toast('Se aplicó el diseño sin cambiar los datos del inventario.', 'Juli y Sebas', 5)
}

function applyConsistentFormatting() {
  const spreadsheet = SpreadsheetApp.getActive()
  const inventory = spreadsheet.getSheetByName(INVENTORY_SHEET)
  const orders = spreadsheet.getSheetByName(ORDERS_SHEET)
  const monthly = spreadsheet.getSheetByName(MONTHLY_SHEET)

  if (inventory) styleInventory_(inventory, Math.max(0, inventory.getLastRow() - 1))
  if (orders) {
    const lastRow = orders.getLastRow()
    if (lastRow > 1) {
      const statusRange = orders.getRange(2, 3, lastRow - 1, 1)
      statusRange.setValues(statusRange.getValues().map(([status]) => [
        status === 'paid' ? 'Pagado' : status === 'pending' ? 'Pendiente' : status === 'cancelled' ? 'Cancelado' : status,
      ]))
    }
    styleOrders_(orders)
  }
  if (monthly) styleMonthly_(monthly)

  if (monthly && inventory && spreadsheet.getSheetByName(SUMMARY_SHEET)) {
    const lastRow = monthly.getLastRow()
    const totals = new Map()
    if (lastRow > 1) {
      const hasCostColumns = monthly.getRange(1, 3).getValue() === 'Costo de ventas con costo registrado (COP)'
      monthly.getRange(2, 1, lastRow - 1, hasCostColumns ? 6 : 3).getValues().forEach((row) => {
        const [month, revenue, cost, grossProfit, units, trackedUnits] = hasCostColumns
          ? row
          : [row[0], row[1], 0, 0, row[2], 0]
        if (!month) return
        const key = month instanceof Date
          ? Utilities.formatDate(month, 'America/Bogota', 'yyyy-MM')
          : String(month)
        totals.set(key, {
          revenue: Number(revenue) || 0,
          cost: Number(cost) || 0,
          grossProfit: Number(grossProfit) || 0,
          units: Number(units) || 0,
          trackedUnits: Number(trackedUnits) || 0,
        })
      })
    }
    writeReports_(spreadsheet, totals)
  }

  spreadsheet.toast('Formato unificado en inventario, pedidos, ventas y resumen.', 'Juli y Sebas', 6)
}

function syncAllInventoryChanges() {
  const spreadsheet = SpreadsheetApp.getActive()
  const sheet = spreadsheet.getSheetByName(INVENTORY_SHEET)
  if (!sheet || sheet.getLastRow() < 2) throw new Error('No hay productos cargados en la hoja Inventario.')
  if (sheet.getRange(1, 5).getValue() !== 'Precio compra (COP)') {
    throw new Error('Actualiza primero el inventario desde la tienda para migrar la hoja al nuevo formato.')
  }

  const lock = LockService.getDocumentLock()
  lock.waitLock(10000)
  try {
    const config = getConfig_()
    const lastRow = sheet.getLastRow()
    const rows = readSheetRange_(sheet.getRange(2, 1, lastRow - 1, 13))
    const updatedCount = syncInventoryRows_(sheet, 2, rows, config)
    updateSummaryMetrics_(spreadsheet)
    spreadsheet.toast(`${updatedCount} producto(s) sincronizado(s).`, 'Juli y Sebas', 6)
  } finally {
    lock.releaseLock()
  }
}

function syncEditedInventory(event) {
  const editedRange = event.range
  const sheet = editedRange.getSheet()
  if (
    sheet.getName() !== INVENTORY_SHEET ||
    sheet.getRange(1, 5).getValue() !== 'Precio compra (COP)'
  ) return

  const firstEditedColumn = editedRange.getColumn()
  const lastEditedColumn = firstEditedColumn + editedRange.getNumColumns() - 1
  if (
    editedRange.getLastRow() < 2 ||
    firstEditedColumn > 5 ||
    lastEditedColumn < 3
  ) {
    return
  }

  const lock = LockService.getDocumentLock()
  if (!lock.tryLock(10000)) {
    markInventoryError_(sheet, editedRange, 'No se pudo sincronizar porque hay otro cambio en curso. Vuelve a editar el stock o el precio.')
    return
  }

  try {
    const startRow = Math.max(2, editedRange.getRow())
    const rowCount = editedRange.getLastRow() - startRow + 1
    const includesPurchaseCost = firstEditedColumn <= 5 && lastEditedColumn >= 5
    if (includesPurchaseCost) registerPurchaseCostChanges_(sheet, startRow, rowCount)
    if (lastEditedColumn < 3 || firstEditedColumn > 4) {
      updateSummaryMetrics_(SpreadsheetApp.getActive())
      SpreadsheetApp.getActive().toast('Costo de compra guardado para calcular la ganancia bruta.', 'Juli y Sebas', 5)
      return
    }
    const config = getConfig_()
    const rows = readSheetRange_(sheet.getRange(startRow, 1, rowCount, 13))
    const updatedCount = syncInventoryRows_(sheet, startRow, rows, config)
    updateSummaryMetrics_(SpreadsheetApp.getActive())
    SpreadsheetApp.getActive().toast(
      `${updatedCount} ${updatedCount === 1 ? 'producto sincronizado' : 'productos sincronizados'} con la tienda.`,
      'Juli y Sebas',
      5,
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo sincronizar el inventario.'
    markInventoryError_(sheet, editedRange, message)
  } finally {
    lock.releaseLock()
  }
}

function syncInventoryRows_(sheet, startRow, rows, config) {
  const rowCount = rows.length
  const remoteProducts = fetchProducts_(config, getAccessToken_(config))
  const remoteById = new Map(remoteProducts.map((product) => [product.id, product]))
  const pendingProducts = []

  rows.forEach((row) => {
    const id = String(row[0]).trim()
    const remote = remoteById.get(id)
    if (!remote) throw new Error(`No se encontró el producto ${id} en la tienda.`)

    const baselineStock = row[10] === '' || row[10] === null ? remote.stock : Number(row[10])
    const baselinePrice = row[11] === '' || row[11] === null
      ? remote.price_in_pesos
      : Number(row[11])
    const sheetStock = Number(row[2])
    const sheetPrice = Number(row[3])
    const stockChanged = sheetStock !== baselineStock
    const priceChanged = sheetPrice !== baselinePrice
    if (!stockChanged && !priceChanged) return

    pendingProducts.push({
      id,
      stock: stockChanged ? sheetStock : remote.stock,
      expected_stock: stockChanged ? baselineStock : remote.stock,
      price_in_pesos: priceChanged ? sheetPrice : remote.price_in_pesos,
      expected_price_in_pesos: priceChanged ? baselinePrice : remote.price_in_pesos,
    })
  })

  validateSheetProducts_(pendingProducts)
  if (pendingProducts.length > 0) {
    const updatedCount = callSupabase_(
      config,
      getAccessToken_(config),
      'rpc/sync_products_from_sheets',
      'post',
      { p_products: pendingProducts },
    )
    if (updatedCount !== pendingProducts.length) {
      throw new Error('La tienda no confirmó la actualización de todos los productos.')
    }
  }

  const latestProducts = fetchProducts_(config, getAccessToken_(config))
  const syncedById = new Map(latestProducts.map((product) => [product.id, product]))
  const currentRows = readSheetRange_(sheet.getRange(startRow, 1, rowCount, 13))
  const visibleValues = currentRows.map((row) => {
    const product = syncedById.get(String(row[0]).trim())
    if (!product) throw new Error(`No se encontró el producto ${row[0]} después de sincronizar.`)
    return [
      product.stock,
      product.price_in_pesos,
      row[4],
      row[4] === '' || row[4] === null ? '' : product.price_in_pesos - Number(row[4]),
      row[4] === '' || row[4] === null || product.price_in_pesos === 0
        ? ''
        : (product.price_in_pesos - Number(row[4])) / product.price_in_pesos,
    ]
  })
  const baselines = currentRows.map((row, index) => [
    visibleValues[index][0],
    visibleValues[index][1],
    row[12],
  ])
  writeSheetRange_(sheet.getRange(startRow, 3, rowCount, 5), visibleValues).clearNote()
  writeSheetRange_(sheet.getRange(startRow, 11, rowCount, 3), baselines)
  sheet.hideColumns(11, 3)
  return pendingProducts.length
}

function registerPurchaseCostChanges_(sheet, startRow, rowCount) {
  const spreadsheet = SpreadsheetApp.getActive()
  const costHistory = getOrCreateCostHistorySheet_(spreadsheet)
  const rows = readSheetRange_(sheet.getRange(startRow, 1, rowCount, 13))
  const historyRows = costHistory.getLastRow() > 1
    ? readSheetRange_(costHistory.getRange(2, 1, costHistory.getLastRow() - 1, 3))
    : []
  const latestById = new Map()
  historyRows.forEach(([id, cost, effectiveAt]) => {
    if (!id || !(effectiveAt instanceof Date)) return
    const current = latestById.get(String(id))
    if (!current || effectiveAt > current.effectiveAt) {
      latestById.set(String(id), { cost: Number(cost), effectiveAt })
    }
  })

  const now = new Date()
  const newHistory = []
  const effectiveDates = rows.map((row) => [row[12]])
  const restoreValues = []
  const errors = []
  rows.forEach((row, index) => {
    const id = String(row[0]).trim()
    const cost = row[4]
    const previous = latestById.get(id)
    if (cost === '' || cost === null) {
      if (previous) {
        restoreValues.push([index, previous.cost])
        errors.push(`El producto ${row[1]} ya tiene un costo registrado. No borres ese valor; ingresa el nuevo costo para mantener el historial.`)
      }
      return
    }
    if (!Number.isSafeInteger(Number(cost)) || Number(cost) < 0 || Number(cost) > 100000000) {
      errors.push(`El costo de compra de ${row[1]} debe ser un entero entre $0 y $100.000.000 COP.`)
      return
    }
    if (!previous || previous.cost !== Number(cost)) {
      newHistory.push([id, Number(cost), now])
      effectiveDates[index] = [now]
    } else if (!row[12]) {
      effectiveDates[index] = [previous.effectiveAt]
    }
  })

  restoreValues.forEach(([index, cost]) => {
    sheet.getRange(startRow + index, 5).setValue(cost)
  })
  if (errors.length > 0) throw new Error(errors.join(' '))

  writeSheetRange_(sheet.getRange(startRow, 13, rowCount, 1), effectiveDates)
  if (newHistory.length > 0) {
    const firstRow = costHistory.getLastRow() + 1
    writeSheetRange_(costHistory.getRange(firstRow, 1, newHistory.length, 3), newHistory)
  }
  updateInventoryProfitColumns_(sheet, startRow, rowCount)
}

function getOrCreateCostHistorySheet_(spreadsheet) {
  const sheet = getOrCreateSheet_(spreadsheet, COST_HISTORY_SHEET)
  if (sheet.getLastRow() === 0) {
    writeSheetRange_(sheet.getRange(1, 1, 1, 3), [['ID producto', 'Costo de compra (COP)', 'Vigente desde']])
    styleDataTable_(sheet, 3, 0)
  }
  sheet.hideSheet()
  return sheet
}

function getPurchaseCostHistory_(spreadsheet) {
  const sheet = spreadsheet.getSheetByName(COST_HISTORY_SHEET)
  if (!sheet || sheet.getLastRow() < 2) return new Map()
  const entries = readSheetRange_(sheet.getRange(2, 1, sheet.getLastRow() - 1, 3))
  const history = new Map()
  entries.forEach(([id, cost, effectiveAt]) => {
    if (
      !id ||
      cost === '' ||
      cost === null ||
      !(effectiveAt instanceof Date) ||
      !Number.isFinite(Number(cost))
    ) return
    const key = String(id)
    const productHistory = history.get(key) || []
    productHistory.push({ cost: Number(cost), effectiveAt })
    history.set(key, productHistory)
  })
  history.forEach((productHistory) => {
    productHistory.sort((a, b) => a.effectiveAt.getTime() - b.effectiveAt.getTime())
  })
  return history
}

function getPurchaseCostAt_(history, productId, orderDate) {
  const entries = history.get(String(productId)) || []
  let cost = null
  for (const entry of entries) {
    if (entry.effectiveAt > orderDate) break
    cost = entry.cost
  }
  return cost
}

function updateInventoryProfitColumns_(sheet, startRow, rowCount) {
  if (rowCount < 1) return
  const rows = readSheetRange_(sheet.getRange(startRow, 4, rowCount, 2))
  const values = rows.map(([salePrice, purchaseCost]) => {
    const sale = Number(salePrice) || 0
    if (purchaseCost === '' || purchaseCost === null) return ['', '']
    const cost = Number(purchaseCost)
    return [sale - cost, sale > 0 ? (sale - cost) / sale : '']
  })
  writeSheetRange_(sheet.getRange(startRow, 6, rowCount, 2), values)
}

function validateSheetProducts_(products) {
  if (products.some((product) =>
    !product.id ||
    !Number.isSafeInteger(product.stock) ||
    product.stock < 0 ||
    !Number.isSafeInteger(product.expected_stock) ||
    product.expected_stock < 0 ||
    !Number.isSafeInteger(product.price_in_pesos) ||
    product.price_in_pesos < 0 ||
    product.price_in_pesos > 100000000 ||
    !Number.isSafeInteger(product.expected_price_in_pesos) ||
    product.expected_price_in_pesos < 0 ||
    product.expected_price_in_pesos > 100000000
  )) {
    throw new Error('Stock debe ser entero no negativo y el precio debe ser un entero entre $0 y $100.000.000 COP.')
  }
}

function markInventoryError_(sheet, editedRange, message) {
  const firstRow = Math.max(2, editedRange.getRow())
  const rowCount = editedRange.getLastRow() - firstRow + 1
  if (rowCount > 0) {
    const firstColumn = Math.max(3, editedRange.getColumn())
    const lastColumn = Math.min(5, editedRange.getLastColumn())
    if (firstColumn <= lastColumn) {
      sheet.getRange(firstRow, firstColumn, rowCount, lastColumn - firstColumn + 1)
        .setNote(`Error de sincronización: ${message}`)
    }
  }
  SpreadsheetApp.getActive().toast(message, 'No se sincronizó el inventario', 10)
}

function installInventoryTrigger_() {
  const handlers = [
    'syncEditedInventory',
    'refreshInventoryFromStoreAutomatically',
    'refreshOrdersAndDashboard',
    'refreshStoreDataAutomatically',
  ]
  ScriptApp.getProjectTriggers()
    .filter((trigger) => handlers.includes(trigger.getHandlerFunction()))
    .forEach((trigger) => ScriptApp.deleteTrigger(trigger))
  ScriptApp.newTrigger('syncEditedInventory')
    .forSpreadsheet(SpreadsheetApp.getActive())
    .onEdit()
    .create()
  ScriptApp.newTrigger('refreshStoreDataAutomatically')
    .timeBased()
    .everyMinutes(5)
    .create()
}

function readSheetRange_(range) {
  return withSheetStorageRetry_(() => range.getValues())
}

function writeSheetRange_(range, values) {
  return withSheetStorageRetry_(() => range.setValues(values))
}

function withSheetStorageRetry_(operation) {
  const maxAttempts = 3
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return operation()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const isTransientStorageError =
        /server error.*storage|error de servidor.*almacenamiento|internal/i.test(message)
      if (!isTransientStorageError || attempt === maxAttempts) throw error
      Utilities.sleep(attempt * 500)
    }
  }
  throw new Error('No se pudo acceder al almacenamiento de Google Sheets después de varios intentos.')
}

function getConfig_() {
  const properties = PropertiesService.getScriptProperties()
  const config = {
    url: (properties.getProperty('SUPABASE_URL') || '').replace(/\/+$/, ''),
    key: properties.getProperty('SUPABASE_PUBLISHABLE_KEY') || '',
    email: (properties.getProperty('ADMIN_EMAIL') || '').trim(),
  }
  if (!config.url || !config.key || !config.email) {
    throw new Error('Configura SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY y ADMIN_EMAIL en las propiedades del proyecto.')
  }
  if (config.email.toLowerCase() !== 'sebas010699@hotmail.com') {
    throw new Error('ADMIN_EMAIL debe ser el correo administrador autorizado en Supabase.')
  }
  if (!/^https:\/\/[^/]+$/.test(config.url)) {
    throw new Error('SUPABASE_URL debe ser la URL HTTPS del proyecto Supabase.')
  }
  return config
}

function signIn_(config, password) {
  return requestJson_(`${config.url}/auth/v1/token?grant_type=password`, {
    method: 'post',
    headers: { apikey: config.key },
    contentType: 'application/json',
    payload: JSON.stringify({ email: config.email, password }),
  })
}

function getAccessToken_(config) {
  const cache = CacheService.getScriptCache()
  const cachedToken = cache.get('SUPABASE_ACCESS_TOKEN')
  if (cachedToken) return cachedToken

  const lock = LockService.getScriptLock()
  lock.waitLock(10000)
  try {
    const tokenAfterLock = cache.get('SUPABASE_ACCESS_TOKEN')
    if (tokenAfterLock) return tokenAfterLock

    const properties = PropertiesService.getScriptProperties()
    const refreshToken = properties.getProperty('SUPABASE_REFRESH_TOKEN')
    if (!refreshToken) {
      return signInWithConfiguredPassword_(config, properties, cache)
    }
    let session
    try {
      session = requestJson_(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'post',
        headers: { apikey: config.key },
        contentType: 'application/json',
        payload: JSON.stringify({ refresh_token: refreshToken }),
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (!/invalid refresh token|refresh token.*not found|invalid_grant/i.test(message)) {
        throw error
      }
      properties.deleteProperty('SUPABASE_REFRESH_TOKEN')
      cache.remove('SUPABASE_ACCESS_TOKEN')
      return signInWithConfiguredPassword_(config, properties, cache)
    }
    properties.setProperty('SUPABASE_REFRESH_TOKEN', session.refresh_token)
    cache.put('SUPABASE_ACCESS_TOKEN', session.access_token, Math.min(session.expires_in - 60, 3000))
    return session.access_token
  } finally {
    lock.releaseLock()
  }
}

function signInWithConfiguredPassword_(config, properties, cache) {
  const password = properties.getProperty('ADMIN_PASSWORD')
  if (!password) {
    throw new Error(
      'La sesión de Supabase venció o fue revocada. En Apps Script → Configuración del proyecto → Propiedades del script, agrega temporalmente ADMIN_PASSWORD con la contraseña del administrador y vuelve a ejecutar “Actualizar todo y activar sincronización automática”.',
    )
  }

  let session
  try {
    session = signIn_(config, password)
  } finally {
    properties.deleteProperty('ADMIN_PASSWORD')
  }
  properties.setProperty('SUPABASE_REFRESH_TOKEN', session.refresh_token)
  cache.put('SUPABASE_ACCESS_TOKEN', session.access_token, Math.min(session.expires_in - 60, 3000))
  return session.access_token
}

function fetchProducts_(config, token) {
  return fetchAllPages_(
    config,
    token,
    'products?select=id%2Cname%2Cstock%2Cprice_in_pesos%2Ccategory%2Cmetal%2Cactive&order=name.asc',
  )
}

function fetchOrders_(config, token) {
  return fetchAllPages_(
    config,
    token,
    'orders?select=id%2Corder_number%2Cstatus%2Ccreated_at%2Corder_items(product_id%2Cproduct_name%2Cunit_price_in_pesos%2Cquantity)&order=created_at.desc',
  )
}

function fetchAllPages_(config, token, query) {
  const rows = []
  for (let offset = 0; offset < 100000; offset += PAGE_SIZE) {
    const page = requestJson_(`${config.url}/rest/v1/${query}`, {
      method: 'get',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${token}`,
        Range: `${offset}-${offset + PAGE_SIZE - 1}`,
        'Range-Unit': 'items',
      },
    })
    rows.push(...page)
    if (page.length < PAGE_SIZE) return rows
  }
  throw new Error('El historial supera el límite de lectura de la hoja.')
}

function callSupabase_(config, token, path, method, payload) {
  return requestJson_(`${config.url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${token}`,
    },
    contentType: 'application/json',
    payload: JSON.stringify(payload),
  })
}

function requestJson_(url, options) {
  const response = UrlFetchApp.fetch(url, { ...options, muteHttpExceptions: true })
  const status = response.getResponseCode()
  const body = response.getContentText()
  let data
  try {
    data = body ? JSON.parse(body) : null
  } catch {
    throw new Error(`Supabase devolvió una respuesta inválida (HTTP ${status}).`)
  }
  if (status < 200 || status >= 300) {
    const message = data && (data.message || data.msg || data.error_description || data.error)
    throw new Error(`Supabase respondió HTTP ${status}${message ? `: ${message}` : '.'}`)
  }
  return data
}

function writeInventory_(spreadsheet, products) {
  const sheet = getOrCreateSheet_(spreadsheet, INVENTORY_SHEET)
  const existingRows = sheet.getLastRow() > 1
    ? readSheetRange_(sheet.getRange(2, 1, sheet.getLastRow() - 1, 13))
    : []
  const existingById = getInventoryStateById_(sheet, existingRows)
  const rows = writeInventoryRows_(products, existingById)
  writeTable_(sheet, inventoryHeaders_(), rows)
  styleInventory_(sheet, rows.length)
}

function inventoryHeaders_() {
  return [
    'ID',
    'Producto',
    'Stock',
    'Precio venta (COP)',
    'Precio compra (COP)',
    'Ganancia bruta / unidad',
    'Margen bruto',
    'Categoría',
    'Metal',
    'Activo',
    'Stock sincronizado',
    'Precio venta sincronizado',
    'Costo vigente desde',
  ]
}

function writeInventoryRows_(products, existingById) {
  return products.map((product) => {
    const existing = existingById.get(product.id)
    const purchaseCost = existing ? existing.purchaseCost : ''
    return [
      product.id,
      product.name,
      product.stock,
      product.price_in_pesos,
      purchaseCost,
      purchaseCost === '' ? '' : product.price_in_pesos - Number(purchaseCost),
      purchaseCost === '' || product.price_in_pesos === 0
        ? ''
        : (product.price_in_pesos - Number(purchaseCost)) / product.price_in_pesos,
      product.category,
      product.metal,
      product.active,
      product.stock,
      product.price_in_pesos,
      existing ? existing.costEffectiveAt : '',
    ]
  })
}

function getInventoryStateById_(sheet, rows) {
  const header = sheet.getLastRow() > 0
    ? readSheetRange_(sheet.getRange(1, 1, 1, Math.max(9, Math.min(sheet.getLastColumn(), 13))))[0]
    : []
  const isCurrentLayout = header[4] === 'Precio compra (COP)'
  return new Map(rows.map((row) => {
    const id = String(row[0])
    return [id, isCurrentLayout
      ? {
          stock: Number(row[2]),
          salePrice: Number(row[3]),
          purchaseCost: row[4],
          stockBaseline: row[10],
          salePriceBaseline: row[11],
          costEffectiveAt: row[12],
        }
      : {
          stock: Number(row[2]),
          salePrice: Number(row[3]),
          purchaseCost: '',
          stockBaseline: row[7],
          salePriceBaseline: row[8],
          costEffectiveAt: '',
        }]
  }))
}

function styleInventory_(sheet, productCount) {
  const lastProductRow = Math.max(2, productCount + 1)
  styleDataTable_(sheet, 10, productCount)
  sheet.getRange(`C2:C${lastProductRow}`).setNumberFormat('0')
  sheet.getRange(`D2:F${lastProductRow}`).setNumberFormat('"$"#,##0')
  sheet.getRange(`G2:G${lastProductRow}`).setNumberFormat('0.0%')
  sheet.getRange(`C2:C${lastProductRow}`).setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireNumberBetween(0, 2147483647)
      .setHelpText('Ingresa un número entero igual o mayor que cero.')
      .setAllowInvalid(false)
      .build(),
  )
  sheet.getRange(`D2:D${lastProductRow}`).setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireNumberBetween(0, 100000000)
      .setHelpText('Ingresa un precio entero entre $0 y $100.000.000 COP.')
      .setAllowInvalid(false)
      .build(),
  )
  sheet.getRange(`E2:E${lastProductRow}`).setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireNumberBetween(0, 100000000)
      .setHelpText('Ingresa el costo unitario pagado al proveedor, en COP.')
      .setAllowInvalid(false)
      .build(),
  )
  sheet.getRange(1, 3).setNote(
    'Edita el stock. Se sincroniza como ajuste para preservar ventas realizadas en paralelo.',
  )
  sheet.getRange(1, 4).setNote(
    'Precio de venta al público. Se sincroniza con la tienda al editar.',
  )
  sheet.getRange(1, 5).setNote(
    'Costo unitario de compra al proveedor. Es un dato privado de esta hoja y no se publica en la tienda. Al cambiarlo se guarda su historial.',
  )
  if (productCount > 0) {
    sheet.getRange(2, 3, productCount, 1).setHorizontalAlignment('center').setFontWeight('bold')
    sheet.getRange(2, 4, productCount, 3).setHorizontalAlignment('right')
    sheet.getRange(2, 10, productCount, 1)
      .setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build())
      .setHorizontalAlignment('center')
    if (!sheet.getFilter()) sheet.getRange(1, 1, productCount + 1, 10).createFilter()
  }
  sheet.setConditionalFormatRules(
    productCount > 0
      ? [
          SpreadsheetApp.newConditionalFormatRule()
            .whenNumberLessThanOrEqualTo(3)
            .setBackground('#fff0e7')
            .setFontColor('#9c452c')
            .setRanges([sheet.getRange(`C2:C${lastProductRow}`)])
            .build(),
      ]
      : [],
  )
  sheet.setColumnWidth(1, 150)
  sheet.setColumnWidth(2, 250)
  sheet.setColumnWidth(3, 90)
  sheet.setColumnWidth(4, 145)
  sheet.setColumnWidth(5, 145)
  sheet.setColumnWidth(6, 155)
  sheet.setColumnWidth(7, 100)
  sheet.setColumnWidth(8, 135)
  sheet.setColumnWidth(9, 105)
  sheet.setColumnWidth(10, 85)
  sheet.hideColumns(1)
  sheet.hideColumns(11, 3)
}

function refreshOrders_(spreadsheet, config, token, refreshCharts) {
  const orders = fetchOrders_(config, token)
  const orderRows = []
  const monthlyTotals = new Map()
  const costHistory = getPurchaseCostHistory_(spreadsheet)

  orders.forEach((order) => {
    const orderDate = new Date(order.created_at)
    ;(order.order_items || []).forEach((item) => {
      const lineTotal = item.unit_price_in_pesos * item.quantity
      const purchaseCost = order.status === 'paid'
        ? getPurchaseCostAt_(costHistory, item.product_id, orderDate)
        : null
      const costTotal = purchaseCost === null ? '' : purchaseCost * item.quantity
      const grossProfit = purchaseCost === null ? '' : lineTotal - costTotal
      orderRows.push([
        order.order_number,
        orderDate,
        order.status === 'paid'
          ? 'Pagado'
          : order.status === 'cancelled'
            ? 'Cancelado'
            : 'Pendiente',
        item.product_name,
        item.quantity,
        item.unit_price_in_pesos,
        lineTotal,
        purchaseCost === null ? '' : purchaseCost,
        costTotal,
        grossProfit,
      ])

      if (order.status === 'paid') {
        const month = Utilities.formatDate(orderDate, 'America/Bogota', 'yyyy-MM')
        const totals = monthlyTotals.get(month) || {
          revenue: 0,
          cost: 0,
          grossProfit: 0,
          units: 0,
          trackedUnits: 0,
        }
        totals.revenue += lineTotal
        totals.units += item.quantity
        if (purchaseCost !== null) {
          totals.cost += costTotal
          totals.grossProfit += grossProfit
          totals.trackedUnits += item.quantity
        }
        monthlyTotals.set(month, totals)
      }
    })
  })

  const ordersSheet = getOrCreateSheet_(spreadsheet, ORDERS_SHEET)
  writeTable_(
    ordersSheet,
    [
      'N.º pedido',
      'Fecha',
      'Estado',
      'Producto',
      'Cantidad',
      'Precio unitario (COP)',
      'Total línea (COP)',
      'Costo compra unitario (COP)',
      'Costo de venta (COP)',
      'Ganancia bruta (COP)',
    ],
    orderRows,
  )
  styleOrders_(ordersSheet)
  writeReports_(spreadsheet, monthlyTotals, refreshCharts !== false)
}

function writeReports_(spreadsheet, monthlyTotals, refreshCharts = true) {
  const inventorySheet = spreadsheet.getSheetByName(INVENTORY_SHEET)
  if (!inventorySheet) throw new Error('No se encontró la hoja Inventario.')

  const monthlySheet = getOrCreateSheet_(spreadsheet, MONTHLY_SHEET)
  const months = [...monthlyTotals.keys()].sort()
  writeTable_(
    monthlySheet,
    [
      'Mes',
      'Ventas pagadas (COP)',
      'Costo de ventas con costo registrado (COP)',
      'Ganancia bruta (COP)',
      'Unidades vendidas',
      'Unidades con costo registrado',
    ],
    months.map((month) => [
      new Date(`${month}-01T12:00:00-05:00`),
      monthlyTotals.get(month).revenue,
      monthlyTotals.get(month).cost,
      monthlyTotals.get(month).grossProfit,
      monthlyTotals.get(month).units,
      monthlyTotals.get(month).trackedUnits,
    ]),
  )
  styleMonthly_(monthlySheet)

  const summary = getOrCreateSheet_(spreadsheet, SUMMARY_SHEET)
  if (refreshCharts) {
    resetSheet_(summary)
    summary.getRange('A1:P12').clear({ contentsOnly: false })
    summary.setHiddenGridlines(true)
    summary.setTabColor('#b08d57')
    for (let column = 1; column <= 16; column++) summary.setColumnWidth(column, 108)
    summary.getRange('A1:P1').merge()
      .setValue('Juli & Sebas  |  Inventario y ventas')
      .setBackground('#213a2c')
      .setFontColor('#fffdf8')
      .setFontFamily('Georgia')
      .setFontSize(22)
      .setVerticalAlignment('middle')
    summary.setRowHeight(1, 52)
    summary.getRange('A2:P2').merge()
      .setValue(`Panel actualizado · ${Utilities.formatDate(new Date(), 'America/Bogota', 'dd MMM yyyy, HH:mm')}`)
      .setBackground('#213a2c')
      .setFontColor('#d9c6a2')
      .setFontSize(10)
      .setVerticalAlignment('middle')
    summary.setRowHeight(2, 30)
    summary.getRange('A3:P3').merge()
      .setValue('RESUMEN DEL NEGOCIO')
      .setFontColor('#6c706a')
      .setFontSize(9)
      .setFontWeight('bold')
      .setVerticalAlignment('middle')
    summary.setRowHeight(3, 28)
    summary.setRowHeight(4, 24)
    summary.setRowHeights(5, 2, 34)
    summary.getRange('A7:P7').merge()
      .setValue('Ganancia bruta estimada: solo pedidos pagados con costo registrado a la fecha de venta; no incluye envíos, comisiones ni otros gastos.')
      .setFontColor('#6c706a')
      .setFontSize(9)
      .setFontStyle('italic')
      .setWrap(true)
      .setVerticalAlignment('middle')
    summary.setRowHeight(7, 32)
    summary.getCharts().forEach((chart) => summary.removeChart(chart))

    const inventoryLastRow = inventorySheet.getLastRow()
    if (inventoryLastRow > 1) {
      summary.insertChart(
        summary.newChart()
          .setChartType(Charts.ChartType.BAR)
          .addRange(inventorySheet.getRange(1, 2, inventoryLastRow, 2))
          .setNumHeaders(1)
          .setOption('title', 'Existencias por producto')
          .setOption('legend', { position: 'none' })
          .setOption('colors', ['#213a2c'])
          .setOption('backgroundColor', '#fffdf8')
          .setOption('fontName', 'Arial')
          .setOption('titleTextStyle', { color: '#1d211d', fontName: 'Georgia', fontSize: 15 })
          .setOption('width', 620)
          .setOption('height', 360)
          .setPosition(9, 1, 0, 0)
          .build(),
      )
    }

    if (months.length > 0) {
      summary.insertChart(
        summary.newChart()
          .setChartType(Charts.ChartType.COLUMN)
          .addRange(monthlySheet.getRange(1, 1, monthlySheet.getLastRow(), 1))
          .addRange(monthlySheet.getRange(1, 2, monthlySheet.getLastRow(), 1))
          .addRange(monthlySheet.getRange(1, 4, monthlySheet.getLastRow(), 1))
          .setNumHeaders(1)
          .setOption('title', 'Ventas y ganancia bruta por mes')
          .setOption('legend', { position: 'bottom' })
          .setOption('colors', ['#b08d57', '#213a2c'])
          .setOption('backgroundColor', '#fffdf8')
          .setOption('fontName', 'Arial')
          .setOption('titleTextStyle', { color: '#1d211d', fontName: 'Georgia', fontSize: 15 })
          .setOption('width', 620)
          .setOption('height', 360)
          .setPosition(9, 7, 0, 0)
          .build(),
      )
    }
  } else {
    summary.getRange('A2').setValue(
      `Panel actualizado · ${Utilities.formatDate(new Date(), 'America/Bogota', 'dd MMM yyyy, HH:mm')}`,
    )
  }
  updateSummaryMetrics_(spreadsheet)
}

function updateSummaryMetrics_(spreadsheet) {
  const summary = spreadsheet.getSheetByName(SUMMARY_SHEET)
  const inventory = spreadsheet.getSheetByName(INVENTORY_SHEET)
  const monthly = spreadsheet.getSheetByName(MONTHLY_SHEET)
  if (!summary || !inventory || !monthly) return

  const inventoryLastRow = inventory.getLastRow()
  const productRows = inventoryLastRow > 1
    ? readSheetRange_(inventory.getRange(2, 2, inventoryLastRow - 1, 9))
    : []
  const activeDesigns = productRows.filter((row) => row[8] === true).length
  const availableUnits = productRows.reduce((total, row) => total + (Number(row[1]) || 0), 0)
  const inventoryValue = productRows.reduce(
    (total, row) => total + (Number(row[1]) || 0) * (Number(row[2]) || 0),
    0,
  )
  const purchaseInventoryValue = productRows.reduce(
    (total, row) => total + (row[3] === '' || row[3] === null ? 0 : (Number(row[1]) || 0) * Number(row[3])),
    0,
  )
  const monthRows = monthly.getLastRow() > 1
    ? readSheetRange_(monthly.getRange(2, 2, monthly.getLastRow() - 1, 5))
    : []
  const paidSales = monthRows.reduce((total, row) => total + (Number(row[0]) || 0), 0)
  const trackedCost = monthRows.reduce((total, row) => total + (Number(row[1]) || 0), 0)
  const grossProfit = monthRows.reduce((total, row) => total + (Number(row[2]) || 0), 0)
  const trackedUnits = monthRows.reduce((total, row) => total + (Number(row[4]) || 0), 0)
  const cards = [
    ['Diseños activos', activeDesigns, '0'],
    ['Unidades disponibles', availableUnits, '0'],
    ['Valor a precio de venta', inventoryValue, '"$"#,##0'],
    ['Costo del inventario', purchaseInventoryValue, '"$"#,##0'],
    ['Ventas pagadas', paidSales, '"$"#,##0'],
    ['Costo de ventas registrado', trackedCost, '"$"#,##0'],
    ['Ganancia bruta estimada', grossProfit, '"$"#,##0'],
    ['Unidades con costo registrado', trackedUnits, '0'],
  ]

  cards.forEach(([label, value, numberFormat], index) => {
    const firstColumn = index * 2 + 1
    const labelRange = summary.getRange(4, firstColumn, 1, 2).merge()
    const valueRange = summary.getRange(5, firstColumn, 2, 2).merge()
    labelRange.setValue(label)
      .setBackground('#e9e5da')
      .setFontColor('#6c706a')
      .setFontSize(9)
      .setFontWeight('bold')
      .setVerticalAlignment('middle')
      .setHorizontalAlignment('left')
    valueRange.setValue(value)
      .setNumberFormat(numberFormat)
      .setBackground('#fffdf8')
      .setFontColor(index >= 4 ? '#b08d57' : '#213a2c')
      .setFontFamily('Georgia')
      .setFontSize(19)
      .setFontWeight('bold')
      .setVerticalAlignment('middle')
      .setHorizontalAlignment('left')
    summary.getRange(4, firstColumn, 3, 2)
      .setBorder(true, true, true, true, false, false, '#e4e1d7', SpreadsheetApp.BorderStyle.SOLID)
  })
}

function getOrCreateSheet_(spreadsheet, name) {
  return spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name)
}

function writeTable_(sheet, headers, rows) {
  resetSheet_(sheet)
  writeSheetRange_(sheet.getRange(1, 1, 1, headers.length), [headers])
  if (rows.length > 0) {
    writeSheetRange_(sheet.getRange(2, 1, rows.length, headers.length), rows)
  }
  styleDataTable_(sheet, headers.length, rows.length)
}

function styleExistingTable_(sheet, columnCount) {
  const lastRow = sheet.getLastRow()
  if (lastRow === 0) return
  styleDataTable_(sheet, columnCount, Math.max(0, lastRow - 1))
}

function styleOrders_(sheet) {
  styleExistingTable_(sheet, 10)
  const lastRow = sheet.getLastRow()
  const dataRowCount = Math.max(0, lastRow - 1)
  sheet.setColumnWidth(1, 100)
  sheet.setColumnWidth(2, 155)
  sheet.setColumnWidth(3, 115)
  sheet.setColumnWidth(4, 245)
  sheet.setColumnWidth(5, 90)
  sheet.setColumnWidth(6, 155)
  sheet.setColumnWidth(7, 155)
  sheet.setColumnWidth(8, 155)
  sheet.setColumnWidth(9, 145)
  sheet.setColumnWidth(10, 155)
  if (dataRowCount === 0) {
    sheet.setConditionalFormatRules([])
    return
  }

  sheet.getRange(`B2:B${lastRow}`).setNumberFormat('dd/mm/yyyy hh:mm')
  sheet.getRange(`F2:J${lastRow}`).setNumberFormat('"$"#,##0')
  sheet.getRange(`A2:C${lastRow}`).setHorizontalAlignment('center')
  sheet.getRange(`E2:E${lastRow}`).setHorizontalAlignment('center')
  sheet.getRange(`F2:J${lastRow}`).setHorizontalAlignment('right')
  const statusRange = sheet.getRange(`C2:C${lastRow}`)
  sheet.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Pagado')
      .setBackground('#e8f2eb')
      .setFontColor('#234f36')
      .setRanges([statusRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Pendiente')
      .setBackground('#fff4dc')
      .setFontColor('#805c19')
      .setRanges([statusRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Cancelado')
      .setBackground('#f0efed')
      .setFontColor('#6c706a')
      .setRanges([statusRange])
      .build(),
  ])
}

function styleMonthly_(sheet) {
  styleExistingTable_(sheet, 6)
  const lastRow = sheet.getLastRow()
  sheet.setColumnWidth(1, 145)
  sheet.setColumnWidth(2, 210)
  sheet.setColumnWidth(3, 165)
  sheet.setColumnWidth(4, 175)
  sheet.setColumnWidth(5, 135)
  sheet.setColumnWidth(6, 175)
  if (lastRow > 1) {
    sheet.getRange(`A2:A${lastRow}`).setNumberFormat('mmm yyyy')
    sheet.getRange(`B2:D${lastRow}`).setNumberFormat('"$"#,##0')
    sheet.getRange(`E2:F${lastRow}`).setNumberFormat('0')
    sheet.getRange(`B2:F${lastRow}`).setHorizontalAlignment('right')
  }
}

function styleDataTable_(sheet, columnCount, dataRowCount) {
  const lastRow = Math.max(dataRowCount + 1, 1)
  const tableRange = sheet.getRange(1, 1, lastRow, columnCount)
  tableRange
    .setFontFamily('Arial')
    .setFontSize(10)
    .setFontColor('#1d211d')
    .setVerticalAlignment('middle')
  sheet.setHiddenGridlines(true)
  sheet.setTabColor('#213a2c')
  sheet.setFrozenRows(1)
  sheet.setRowHeight(1, 36)
  sheet.getRange(1, 1, 1, columnCount)
    .setBackground('#213a2c')
    .setFontColor('#fffdf8')
    .setFontWeight('bold')
    .setFontSize(9)
    .setBorder(false, false, true, false, false, false, '#b08d57', SpreadsheetApp.BorderStyle.SOLID_MEDIUM)

  if (dataRowCount > 0) {
    const dataRange = sheet.getRange(2, 1, dataRowCount, columnCount)
    dataRange
      .setBorder(false, false, true, false, false, false, '#e4e1d7', SpreadsheetApp.BorderStyle.SOLID)
      .setBackgrounds(
        Array.from({ length: dataRowCount }, (_, index) =>
          Array(columnCount).fill(index % 2 === 0 ? '#fffdf8' : '#f7f5ef'),
        ),
      )
    sheet.setRowHeights(2, dataRowCount, 30)
    const existingFilter = sheet.getFilter()
    if (existingFilter) existingFilter.remove()
    sheet.getRange(1, 1, dataRowCount + 1, columnCount).createFilter()
  }
}

function resetSheet_(sheet) {
  const existingFilter = sheet.getFilter()
  if (existingFilter) existingFilter.remove()
  sheet.getBandings().forEach((banding) => banding.remove())
  sheet.getCharts().forEach((chart) => sheet.removeChart(chart))
  sheet.getDataRange().getMergedRanges().forEach((range) => range.breakApart())
  sheet.clear()
  sheet.clearConditionalFormatRules()
  sheet.setFrozenRows(0)
}
