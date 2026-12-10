// Editors live with their screens; this module owns the single submit listener.
export function createStaffForms({
  dialog, heading, send, kitchen, service, menu, tables, people, promotions, settings
}) {
  function editForm(type, id) {
    const editors = {
      'flag-kitchen': kitchen, 'resolve-kitchen': kitchen,
      'table-ready': service, 'reassign-serving': service,
      'menu-item': menu, category: menu, menu: menu,
      table: tables, branch: tables,
      employee: people, 'employee-password': people,
      promotion: promotions, settings: settings
    };
    editors[type]?.editForm(type, id);
  }

  dialog.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    const values = new FormData(form);
    const task = form.dataset.form;
    const id = form.dataset.id;
    const input = { ...Object.fromEntries(values), ...(id ? { id } : {}) };
    if (task === 'payment') delete input.tendered;
    if (task === 'reassign-serving' && input.employee === 'queue') input.employee = '';
    const feedback = form.querySelector('.feedback');
    const button = form.querySelector('button');
    button.disabled = true;
    feedback.textContent = 'Saving…';
    try {
      await menu.prepareInput(task, input, values, id);
      tables.prepareInput(task, input, values, id);
      promotions.prepareInput(task, input, values);
      settings.prepareInput(task, input, values);
      service.prepareInput(task, input);
      const refreshed = await send(task, input);
      dialog.close();
      if (!refreshed) heading.focus({ preventScroll: true });
      if (refreshed && task === 'menu' && !id) menu.afterSave(input);
    } catch (error) {
      feedback.textContent = error.message;
    }
    finally {
      button.disabled = false;
    }
  });
  return { editForm };
}
