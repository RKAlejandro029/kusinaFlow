// Kitchen lanes, station selection, preparation issues, and optional new-order sounds.
import { ui } from '../i18n.js';
import { notify } from '../app.js';
import { area, select, toolbar } from './ui.js';
import { stationFor } from './order-ticket.js';

export function createKitchen(state, { ticket, content, soundButton, form, render }) {
  let audio;
  let soundEnabled = false;

  function kitchen() {
    const columns = [
      [['received'], 'New orders', 'No new kitchen orders.'],
      [['confirmed', 'preparing'], 'In progress', 'Nothing being prepared.'],
      [['ready'], 'Recently ready', 'Nothing ready to serve.']
    ];
    const stationNames = new Set(
      state.data.orders.filter(order => order.kitchenReleased
        && ['received', 'confirmed', 'preparing', 'ready'].includes(order.status))
        .flatMap(order => order.items.map(stationFor))
    );
    if (state.kitchenStation) stationNames.add(state.kitchenStation);
    const stationPicker = [...stationNames].some(name => name !== 'General')
      ? toolbar(
        'Kitchen station',
        select(
          'kitchen-station',
          'Show tickets for',
          [['', 'All stations'], ...[...stationNames].sort().map(name => [name, name])],
          state.kitchenStation
        )
      )
      : '';

    return stationPicker + '<div class="kitchen-grid">'
      + columns.map(([statuses, title, fallback], index) => {
        const orders = state.data.orders.filter(order => statuses.includes(order.status) && order.kitchenReleased
          && (!state.kitchenStation || order.items.some(line => stationFor(line) === state.kitchenStation)))
          .sort((a, b) =>
            Date.parse(a.serviceApprovedAt || a.payment.paidAt
              || a.createdAt) - Date.parse(b.serviceApprovedAt || b.payment.paidAt || b.createdAt));

        return '<section class="kitchen-column" data-lane="' + index + '"><h2>' + ui(title)
          + ' <span>' + orders.length + '</span></h2>' + (orders.length
            ? orders.map(ticket).join('')
            : '<p class="muted">' + fallback + '</p>') + '</section>';
      }).join('') + '</div>';
  }

  function playNewOrderSound() {
    if (!soundEnabled || audio?.state !== 'running') return;
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    const now = audio.currentTime;
    oscillator.frequency.value = 700;
    volume.gain.setValueAtTime(0.055, now);
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.23);
  }

  async function toggleKitchenSound() {
    if (soundEnabled) {
      soundEnabled = false;
    } else {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return notify('Sound is unavailable on this device.', true);
      audio ??= new Audio();
      await audio.resume();
      soundEnabled = audio.state === 'running';
    }
    soundButton.setAttribute('aria-pressed', String(soundEnabled));
    notify(soundEnabled ? 'Kitchen sounds on.' : 'Kitchen sounds off.');
    if (soundEnabled) playNewOrderSound();
  }

  function editForm(type, id) {
    if (type === 'flag-kitchen' || type === 'resolve-kitchen') {
      form(
        type,
        type === 'flag-kitchen' ? 'Flag kitchen issue' : 'Resolve kitchen issue',
        area('reason', type === 'flag-kitchen' ? 'What happened?' : 'How was it resolved?'),
        id
      );

      return;
    }
  }

  function changeStation(value) {
    state.kitchenStation = value;
    render();
    content.querySelector('[name="kitchen-station"]')?.focus();

    return;
  }

  return { render: kitchen, playNewOrderSound, toggleKitchenSound, editForm, changeStation };
}
