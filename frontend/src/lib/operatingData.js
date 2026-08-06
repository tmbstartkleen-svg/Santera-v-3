export function countOperatingRecords(records = {}) {
  return Object.values(records || {}).reduce(
    (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
    0
  )
}

export function shouldUseServerRecords(serverCount, localRecords = {}) {
  return Number(serverCount || 0) > 0 || countOperatingRecords(localRecords) === 0
}

export function shouldUseServerList(serverList, localList = []) {
  return Array.isArray(serverList) && (serverList.length > 0 || localList.length === 0)
}
