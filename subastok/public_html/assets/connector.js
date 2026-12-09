/* SubasTok: reads TikTok LIVE gifts through the Euler Stream WebSocket and forwards them to the server.
   Several connectors (panel + overlay) can run at once: the server ignores repeated gift keys. */
(function () {
  'use strict';

  function pick(obj, paths) {
    for (var i = 0; i < paths.length; i++) {
      var cur = obj;
      var parts = paths[i].split('.');
      for (var j = 0; j < parts.length && cur != null; j++) cur = cur[parts[j]];
      if (cur !== undefined && cur !== null && cur !== '') return cur;
    }
    return undefined;
  }

  function firstUrl(img) {
    if (!img) return '';
    if (typeof img === 'string') return img;
    var list = img.urlList || img.url_list || img.urls || img.url;
    if (Array.isArray(list)) return list[0] || '';
    return typeof list === 'string' ? list : '';
  }

  /** Turns one Euler message into {key, uid, name, avatar, coins, gift} or null. */
  function parseGift(msg) {
    if (!msg || typeof msg !== 'object') return null;
    var type = String(msg.type || msg.event || msg.method || '');
    var data = msg.data || msg.payload || msg;
    var isGiftType = /^(webcast)?gift(message)?$/i.test(type) || /WebcastGiftMessage/i.test(type);
    var gift = data.gift || data.giftDetails || data.extendedGiftInfo || null;
    var diamonds = Number(pick(data, ['gift.diamondCount', 'gift.diamond_count', 'giftDetails.diamondCount', 'extendedGiftInfo.diamond_count', 'diamondCount']) || 0);
    if (!isGiftType && !(gift && diamonds)) return null;
    if (!diamonds) return null;

    var user = data.user || data.sender || {};
    var uniqueId = pick(user, ['uniqueId', 'displayId', 'display_id', 'username']) || pick(data, ['uniqueId']);
    var userId = pick(user, ['userId', 'idStr', 'id', 'id_str']) || pick(data, ['userId']) || uniqueId;
    if (!userId) return null;
    var nickname = pick(user, ['nickname', 'nickName']) || pick(data, ['nickname']) || uniqueId || String(userId);
    var avatar = firstUrl(user.profilePicture) || firstUrl(user.avatarThumb) || firstUrl(user.avatarMedium) ||
      firstUrl(user.avatar_thumb) || String(pick(data, ['profilePictureUrl']) || '');

    var giftType = Number(pick(data, ['gift.type', 'giftDetails.giftType', 'giftType']) || 0);
    var repeat = Math.max(1, Number(pick(data, ['repeatCount', 'repeat_count', 'comboCount']) || 1));
    var giftId = String(pick(data, ['giftId', 'gift.id', 'gift_id']) || '');
    var groupId = String(pick(data, ['groupId', 'group_id']) || '');
    var msgId = String(pick(data, ['msgId', 'common.msgId', 'common.msg_id', 'logId', 'log_id', 'orderId']) || '');
    var giftName = String(pick(data, ['gift.name', 'giftDetails.giftName', 'giftName', 'describe']) || '');

    var key;
    if (giftType === 1 && groupId && groupId !== '0') {
      // Streak: every update carries the running count, so one key per streak.
      key = 'st:' + userId + ':' + giftId + ':' + groupId;
    } else if (msgId && msgId !== '0') {
      key = 'm:' + msgId;
    } else {
      var t = String(pick(data, ['common.createTime', 'createTime', 'timestamp']) || Date.now());
      key = 'f:' + userId + ':' + giftId + ':' + repeat + ':' + t;
    }
    return {
      key: key,
      uid: 'tt:' + String(userId),
      name: String(nickname).slice(0, 60),
      avatar: /^https:\/\//.test(avatar) ? avatar : '',
      coins: diamonds * repeat,
      gift: giftName.slice(0, 80)
    };
  }

  var CLOSE_REASONS = {
    4401: { text: 'La clave de Euler Stream no es válida.', retry: false },
    4400: { text: 'Usuario de TikTok o clave no válidos.', retry: false },
    4403: { text: 'La clave no tiene permiso para este usuario.', retry: false },
    4404: { text: 'No estás en vivo. Reintentando cada 20 s…', retry: 20000 },
    4005: { text: 'El LIVE terminó. Reintentando cada 20 s…', retry: 20000 },
    4006: { text: 'Sin actividad del LIVE. Reconectando…', retry: 5000 },
    4429: { text: 'Demasiadas conexiones con esta clave. Reintentando en 60 s…', retry: 60000 },
    4555: { text: 'Conexión renovada.', retry: 1000 }
  };

  function Connector(opts) {
    this.opts = opts; // {endpoint, headers, getConfig: async () => ({tiktok_user, key}), onStatus(state, text)}
    this.ws = null;
    this.queue = [];
    this.stopped = true;
    this.timer = null;
    this.flushing = false;
    this.attempt = 0;
  }

  Connector.prototype.status = function (state, text) {
    if (this.opts.onStatus) this.opts.onStatus(state, text);
  };

  Connector.prototype.start = function () {
    this.stopped = false;
    this.connect();
  };

  Connector.prototype.stop = function () {
    this.stopped = true;
    clearTimeout(this.timer);
    if (this.ws) { try { this.ws.close(1000); } catch (e) {} }
    this.ws = null;
    this.status('off', 'Desconectado');
  };

  Connector.prototype.retry = function (ms, text) {
    var self = this;
    clearTimeout(this.timer);
    if (this.stopped) return;
    this.status('wait', text);
    this.timer = setTimeout(function () { self.connect(); }, ms);
  };

  Connector.prototype.connect = async function () {
    var self = this;
    if (this.stopped) return;
    var cfg;
    try {
      cfg = await this.opts.getConfig();
    } catch (e) {
      return this.retry(10000, 'Sin conexión con SubasTok. Reintentando…');
    }
    if (!cfg || !cfg.tiktok_user || !cfg.key) {
      this.stopped = true;
      return this.status('error', 'Falta tu usuario de TikTok o la clave de Euler Stream.');
    }
    this.status('wait', 'Conectando con @' + cfg.tiktok_user + '…');
    var url = 'wss://ws.eulerstream.com?uniqueId=' + encodeURIComponent(cfg.tiktok_user) + '&apiKey=' + encodeURIComponent(cfg.key);
    var ws;
    try {
      ws = new WebSocket(url);
    } catch (e) {
      return this.retry(10000, 'No se pudo abrir la conexión. Reintentando…');
    }
    this.ws = ws;
    ws.onopen = function () {
      self.attempt = 0;
      self.status('on', 'Conectado a @' + cfg.tiktok_user);
    };
    ws.onmessage = function (ev) {
      if (typeof ev.data !== 'string') return;
      var data;
      try { data = JSON.parse(ev.data); } catch (e) { return; }
      var list = Array.isArray(data) ? data : (data.messages || data.events || [data]);
      for (var i = 0; i < list.length; i++) {
        var g = parseGift(list[i]);
        if (g) self.queue.push(g);
      }
      if (self.queue.length) self.flush();
    };
    ws.onclose = function (ev) {
      if (self.ws !== ws) return;
      self.ws = null;
      if (self.stopped) return;
      var r = CLOSE_REASONS[ev.code];
      if (r && r.retry === false) {
        self.stopped = true;
        return self.status('error', r.text);
      }
      self.attempt++;
      var wait = r ? r.retry : Math.min(30000, 2000 * self.attempt);
      self.retry(wait, r ? r.text : 'Se perdió la conexión. Reintentando…');
    };
  };

  Connector.prototype.flush = async function () {
    if (this.flushing || !this.queue.length) return;
    this.flushing = true;
    var batch = this.queue.splice(0, 50);
    try {
      var res = await fetch(this.opts.endpoint, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, this.opts.headers || {}),
        credentials: 'same-origin',
        body: JSON.stringify({ gifts: batch })
      });
      if (res.status >= 500 || res.status === 429) throw new Error('retry');
    } catch (e) {
      this.queue = batch.concat(this.queue).slice(0, 500);
      var self = this;
      this.flushing = false;
      setTimeout(function () { self.flush(); }, 1500);
      return;
    }
    this.flushing = false;
    if (this.queue.length) this.flush();
  };

  window.SubasTokConnector = Connector;
  window.SubasTokParseGift = parseGift;
})();
