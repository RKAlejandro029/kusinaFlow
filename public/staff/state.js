// One mutable staff response. Features read state.data at use time; refresh replaces it.
export function createStaffState(data) {
  return {
    data,
    active: '',
    denied: false,
    selectedMenu: 'default',
    kitchenStation: '',
    orderFilters: { search: '', status: '', payment: '', date: '' },
    salesSelection: { days: 7, branch: '', search: '', status: '' }
  };
}
