function createPaginationState(pageSize = 10) {
  return {
    pageSize,
    pageIndex: 0,
    hasMore: true,
    loading: false,
    initialized: false
  }
}

function getPaginationQuery(state = {}) {
  const pageSize = Number(state.pageSize) || 10
  const pageIndex = Number(state.pageIndex) || 0
  return {
    skip: pageIndex * pageSize,
    limit: pageSize
  }
}

function resolvePaginationState(state = {}, batchLength = 0, isRefresh = false) {
  const pageSize = Number(state.pageSize) || 10
  const currentPageIndex = Number(state.pageIndex) || 0
  return {
    ...state,
    pageIndex: isRefresh ? 1 : currentPageIndex + 1,
    hasMore: batchLength >= pageSize,
    loading: false,
    initialized: true
  }
}

function mergePageItems(currentList = [], nextList = [], isRefresh = false) {
  return isRefresh ? nextList : currentList.concat(nextList)
}

module.exports = {
  createPaginationState,
  getPaginationQuery,
  resolvePaginationState,
  mergePageItems
}
