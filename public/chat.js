function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

const toggle = document.getElementById('chat-toggle');
const root = document.getElementById('chat-root');

if (toggle && root) {
  toggle.addEventListener('click', async () => {
    const open = root.classList.toggle('open');
    root.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open && !root.dataset.ready) {
      try {
        const res = await fetch('/api/bot/token');
        if (res.ok) {
          const json = await res.json();
          await loadScript('https://cdn.botframework.com/botframework-webchat/latest/webchat.js');
          const store = window.WebChat.createStore({}, ({ dispatch }) => next => action => next(action));
          window.WebChat.renderWebChat({ directLine: window.WebChat.createDirectLine({ token: json.token }), store }, root);
          root.dataset.ready = '1';
        } else {
          initFallback();
        }
      } catch (e) {
        initFallback();
      }
    }
  });
}

function initFallback() {
  root.innerHTML = '';
  const wrap = document.createElement('div');
  wrap.className = 'fallback-chat';
  const header = document.createElement('header');
  header.innerHTML = '<strong>Soporte</strong>';
  const msgs = document.createElement('div');
  msgs.className = 'messages';
  const form = document.createElement('form');
  const input = document.createElement('input');
  input.placeholder = 'Escribe tu consulta';
  const send = document.createElement('button');
  send.type = 'submit';
  send.textContent = 'Enviar';
  form.appendChild(input);
  form.appendChild(send);
  wrap.appendChild(header);
  wrap.appendChild(msgs);
  wrap.appendChild(form);
  root.appendChild(wrap);
  msgBot('Hola, ¿en qué puedo ayudarte?');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    msgMe(text);
    const ans = answer(text);
    setTimeout(() => msgBot(ans), 300);
    input.value = '';
  });
}

function msgBot(t) {
  const m = document.createElement('div');
  m.className = 'msg bot';
  m.textContent = t;
  document.querySelector('.messages').appendChild(m);
}

function msgMe(t) {
  const m = document.createElement('div');
  m.className = 'msg me';
  m.textContent = t;
  document.querySelector('.messages').appendChild(m);
}

function answer(t) {
  const s = t.toLowerCase();
  if (s.includes('pago') || s.includes('pagar')) return 'Aceptamos tarjetas, transferencias y billeteras digitales.';
  if (s.includes('entrega') || s.includes('envio') || s.includes('envío')) return 'El tiempo de entrega es de 2 a 5 días hábiles.';
  if (s.includes('disponibilidad') || s.includes('stock')) return 'El stock se muestra en la página de cada producto.';
  if (s.includes('auriculares') || s.includes('compatibilidad')) return 'Los auriculares son compatibles con iOS y Android.';
  if (s.includes('smartwatch') || s.includes('agua')) return 'El smartwatch tiene certificación 5ATM para inmersión ligera.';
  if (s.includes('devolucion') || s.includes('devolución') || s.includes('garantia') || s.includes('garantía')) return 'Ofrecemos 12 meses de garantía y 7 días para devoluciones.';
  return 'Puedo ayudarte con pagos, envíos, disponibilidad y especificaciones. ¿Qué necesitas?';
}