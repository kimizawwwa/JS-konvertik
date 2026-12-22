// Небольшой планировщик: категории и расходы хранятся в LocalStorage.
const STORAGE_KEY = 'envelopes-budget-planner-v1';

const starterCategories = [
  { id: 'cat-food', name: 'Продукты', limit: 18000 },
  { id: 'cat-home', name: 'Дом', limit: 10000 },
  { id: 'cat-transport', name: 'Транспорт', limit: 6000 },
  { id: 'cat-other', name: 'Другое', limit: 5000 }
];

let state = loadState();

const elements = {
  month: document.querySelector('#monthInput'),
  totalLimit: document.querySelector('#totalLimit'),
  totalSpent: document.querySelector('#totalSpent'),
  totalRemaining: document.querySelector('#totalRemaining'),
  overallProgress: document.querySelector('#overallProgress'),
  overallPercent: document.querySelector('#overallPercent'),
  categoriesList: document.querySelector('#categoriesList'),
  emptyCategories: document.querySelector('#emptyCategories'),
  categoryCount: document.querySelector('#categoryCount'),
  expenseCategory: document.querySelector('#expenseCategory'),
  expenseForm: document.querySelector('#expenseForm'),
  expenseAmount: document.querySelector('#expenseAmount'),
  expenseNote: document.querySelector('#expenseNote'),
  expenseDate: document.querySelector('#expenseDate'),
  expenseMessage: document.querySelector('#expenseMessage'),
  categoryForm: document.querySelector('#categoryForm'),
  categoryName: document.querySelector('#categoryName'),
  categoryLimit: document.querySelector('#categoryLimit'),
  categoryMessage: document.querySelector('#categoryMessage'),
  historyList: document.querySelector('#historyList'),
  emptyHistory: document.querySelector('#emptyHistory'),
  historyCount: document.querySelector('#historyCount')
};

const colors = ['#83bd96', '#b8a4db', '#e2ba58', '#e5a18c'];

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || !Array.isArray(saved.categories) || !Array.isArray(saved.transactions)) {
      return { categories: starterCategories.map(item => ({ ...item })), transactions: [] };
    }

    const categories = saved.categories.filter(item =>
      item && typeof item.id === 'string' && typeof item.name === 'string' &&
      Number.isFinite(Number(item.limit)) && Number(item.limit) > 0
    ).map(item => ({ id: item.id, name: item.name, limit: Number(item.limit) }));

    const transactions = saved.transactions.filter(item =>
      item && typeof item.id === 'string' && typeof item.categoryId === 'string' &&
      Number.isFinite(Number(item.amount)) && Number(item.amount) > 0 && isValidDate(item.date)
    ).map(item => ({
      id: item.id,
      categoryId: item.categoryId,
      amount: Number(item.amount),
      note: typeof item.note === 'string' ? item.note : '',
      date: item.date
    }));

    return { categories, transactions };
  } catch (error) {
    // Если данные повреждены или хранилище недоступно, загрузим стартовые категории.
    return { categories: starterCategories.map(item => ({ ...item })), transactions: [] };
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    return false;
  }
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function currentDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function currentMonth() {
  return currentDate().slice(0, 7);
}

function money(value) {
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(value)} сом`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function getMonthTransactions(month) {
  return state.transactions.filter(item => item.date.slice(0, 7) === month);
}

function spentForCategory(categoryId, monthTransactions) {
  return monthTransactions
    .filter(item => item.categoryId === categoryId)
    .reduce((sum, item) => sum + item.amount, 0);
}

function categoryLabel(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return `${count} категорий`;
  if (last === 1) return `${count} категория`;
  if (last >= 2 && last <= 4) return `${count} категории`;
  return `${count} категорий`;
}

function recordLabel(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return `${count} записей`;
  if (last === 1) return `${count} запись`;
  if (last >= 2 && last <= 4) return `${count} записи`;
  return `${count} записей`;
}

function render() {
  const month = elements.month.value || currentMonth();
  const monthTransactions = getMonthTransactions(month);
  const totalLimit = state.categories.reduce((sum, category) => sum + category.limit, 0);
  const totalSpent = monthTransactions.reduce((sum, item) => sum + item.amount, 0);
  const totalRemaining = totalLimit - totalSpent;
  const percentage = totalLimit > 0 ? Math.round(totalSpent / totalLimit * 100) : 0;

  elements.totalLimit.textContent = money(totalLimit);
  elements.totalSpent.textContent = money(totalSpent);
  elements.totalRemaining.textContent = money(Math.max(0, totalRemaining));
  elements.totalRemaining.classList.toggle('over-label', totalRemaining < 0);
  elements.overallProgress.style.width = `${Math.min(100, percentage)}%`;
  elements.overallProgress.style.background = percentage > 100 ? '#e48570' : '';
  elements.overallPercent.textContent = `${percentage}%`;
  elements.categoryCount.textContent = categoryLabel(state.categories.length);
  elements.emptyCategories.hidden = state.categories.length > 0;

  renderCategories(monthTransactions);
  renderCategoryOptions();
  renderHistory(monthTransactions);
}

function renderCategories(monthTransactions) {
  elements.categoriesList.innerHTML = state.categories.map((category, index) => {
    const spent = spentForCategory(category.id, monthTransactions);
    const remaining = category.limit - spent;
    const percent = category.limit > 0 ? spent / category.limit * 100 : 0;
    const fillClass = percent > 100 ? 'over' : percent >= 80 ? 'warning' : '';
    const hasTransactions = state.transactions.some(item => item.categoryId === category.id);
    const color = colors[index % colors.length];

    return `<article class="envelope-card">
      <div class="envelope-top">
        <div class="envelope-title-wrap">
          <span class="envelope-color" style="background:${color}"></span>
          <span class="envelope-name" title="${escapeHtml(category.name)}">${escapeHtml(category.name)}</span>
        </div>
        <div class="envelope-actions">
          <button class="icon-button" type="button" data-edit="${escapeHtml(category.id)}" aria-label="Изменить лимит для ${escapeHtml(category.name)}" title="Изменить лимит">✎</button>
          <button class="icon-button" type="button" data-delete="${escapeHtml(category.id)}" aria-label="Удалить ${escapeHtml(category.name)}" title="${hasTransactions ? 'Нельзя удалить конверт с записями' : 'Удалить конверт'}" ${hasTransactions ? 'disabled' : ''}>×</button>
        </div>
      </div>
      <div class="envelope-amount"><strong>${money(spent)}</strong><span>из ${money(category.limit)}</span></div>
      <div class="progress-track" aria-label="Использовано ${Math.round(percent)} процентов лимита">
        <div class="progress-fill ${fillClass}" style="width:${Math.min(100, percent)}%"></div>
      </div>
      <div class="envelope-bottom"><span>Потрачено</span><span class="${remaining < 0 ? 'over-label' : ''}">${remaining >= 0 ? `Осталось ${money(remaining)}` : `Превышение ${money(Math.abs(remaining))}`}</span></div>
      <form class="limit-form" data-limit-form="${escapeHtml(category.id)}" hidden>
        <label>Новый лимит, сом<input type="number" min="0.01" step="0.01" value="${category.limit}" required></label>
        <button class="limit-save" type="submit">Сохранить</button>
      </form>
    </article>`;
  }).join('');
}

function renderCategoryOptions() {
  const selected = elements.expenseCategory.value;
  if (state.categories.length === 0) {
    elements.expenseCategory.innerHTML = '<option value="">Сначала добавь конверт</option>';
    elements.expenseCategory.disabled = true;
    elements.expenseForm.querySelector('button[type="submit"]').disabled = true;
    return;
  }

  elements.expenseCategory.disabled = false;
  elements.expenseForm.querySelector('button[type="submit"]').disabled = false;
  elements.expenseCategory.innerHTML = state.categories.map(category =>
    `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`
  ).join('');
  if (state.categories.some(category => category.id === selected)) elements.expenseCategory.value = selected;
}

function renderHistory(monthTransactions) {
  const sorted = [...monthTransactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  elements.historyCount.textContent = recordLabel(sorted.length);
  elements.emptyHistory.hidden = sorted.length > 0;
  elements.historyList.innerHTML = sorted.map(item => {
    const category = state.categories.find(entry => entry.id === item.categoryId);
    const title = item.note.trim() || (category ? category.name : 'Удаленный конверт');
    const subtitle = `${category ? escapeHtml(category.name) : 'Без категории'} · ${formatDate(item.date)}`;
    return `<div class="history-row">
      <div class="history-main">
        <span class="history-symbol" aria-hidden="true">↘</span>
        <div class="history-description"><strong>${escapeHtml(title)}</strong><span>${subtitle}</span></div>
      </div>
      <span class="history-amount">− ${money(item.amount)}</span>
      <button class="icon-button" type="button" data-transaction-delete="${escapeHtml(item.id)}" aria-label="Удалить расход: ${escapeHtml(title)}" title="Удалить расход">×</button>
    </div>`;
  }).join('');
}

function formatDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(new Date(year, month - 1, day));
}

function showMessage(element, message) {
  element.textContent = message;
}

elements.month.value = currentMonth();
elements.expenseDate.value = currentDate();
elements.month.addEventListener('change', render);

elements.expenseForm.addEventListener('submit', event => {
  event.preventDefault();
  const categoryId = elements.expenseCategory.value;
  const amount = Number(elements.expenseAmount.value);
  const date = elements.expenseDate.value;
  const categoryExists = state.categories.some(category => category.id === categoryId);

  if (!categoryExists) return showMessage(elements.expenseMessage, 'Сначала выбери существующий конверт.');
  if (!Number.isFinite(amount) || amount <= 0) return showMessage(elements.expenseMessage, 'Укажи сумму больше нуля.');
  if (!isValidDate(date)) return showMessage(elements.expenseMessage, 'Проверь дату расхода.');

  state.transactions.push({
    id: makeId('expense'), categoryId, amount: Math.round(amount * 100) / 100,
    note: elements.expenseNote.value.trim(), date
  });
  const saved = saveState();
  elements.month.value = date.slice(0, 7);
  elements.expenseForm.reset();
  elements.expenseDate.value = currentDate();
  showMessage(elements.expenseMessage, saved ? '' : 'Расход добавлен, но браузер не смог сохранить его.');
  render();
});

elements.categoryForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = elements.categoryName.value.trim();
  const limit = Number(elements.categoryLimit.value);

  if (!name) return showMessage(elements.categoryMessage, 'Введи название конверта.');
  if (state.categories.some(category => category.name.toLocaleLowerCase('ru-RU') === name.toLocaleLowerCase('ru-RU'))) {
    return showMessage(elements.categoryMessage, 'Конверт с таким названием уже есть.');
  }
  if (!Number.isFinite(limit) || limit <= 0) return showMessage(elements.categoryMessage, 'Лимит должен быть больше нуля.');

  state.categories.push({ id: makeId('category'), name, limit: Math.round(limit * 100) / 100 });
  const saved = saveState();
  elements.categoryForm.reset();
  showMessage(elements.categoryMessage, saved ? '' : 'Конверт добавлен, но браузер не смог сохранить его.');
  render();
});

elements.categoriesList.addEventListener('click', event => {
  const editButton = event.target.closest('[data-edit]');
  const deleteButton = event.target.closest('[data-delete]');

  if (editButton) {
    const form = elements.categoriesList.querySelector(`[data-limit-form="${CSS.escape(editButton.dataset.edit)}"]`);
    if (form) {
      form.hidden = !form.hidden;
      if (!form.hidden) form.querySelector('input').focus();
    }
  }

  if (deleteButton && !deleteButton.disabled) {
    state.categories = state.categories.filter(category => category.id !== deleteButton.dataset.delete);
    saveState();
    render();
  }
});

elements.categoriesList.addEventListener('submit', event => {
  const form = event.target.closest('[data-limit-form]');
  if (!form) return;
  event.preventDefault();
  const category = state.categories.find(item => item.id === form.dataset.limitForm);
  const limit = Number(form.querySelector('input').value);
  if (!category || !Number.isFinite(limit) || limit <= 0) return;
  category.limit = Math.round(limit * 100) / 100;
  saveState();
  render();
});

elements.historyList.addEventListener('click', event => {
  const button = event.target.closest('[data-transaction-delete]');
  if (!button) return;
  state.transactions = state.transactions.filter(item => item.id !== button.dataset.transactionDelete);
  saveState();
  render();
});

render();
