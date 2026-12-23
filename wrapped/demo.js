/* Invented export with TikTok's own structure, so the demo goes through the same reader as a real file. */
(function (root) {
  'use strict';
  root.demoExport = function (year) {
    let seed = 20;
    const random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pick = (list) => list[Math.floor(random() ** 1.7 * list.length)];
    const stamp = (t) => new Date(t).toISOString().slice(0, 19).replace('T', ' ');
    const watch = [], likes = [], comments = [], searches = [], shares = [], favorites = [];
    const chats = { 'cata.rojas': [], 'benja_mp4': [], 'la.javi': [], 'primo.nico': [] };
    const phrases = ['literal yo', 'necesito la parte 2', 'JAJAJA no puede ser 😭', 'quién más llegó tarde 😭', 'el gato tiene razón'];
    const terms = ['receta pan amasado', 'gatos chistosos', 'cómo doblar una sábana', 'rutina de espalda', 'outfits invierno'];
    const end = new Date(year, 11, 17).getTime();
    for (let day = new Date(year, 5, 20); day.getTime() <= end; day.setDate(day.getDate() + 1)) {
      const weekend = day.getDay() % 6 === 0;
      const starts = [7.6, 13.2, 18.5, 21.6, 23.3].filter(() => random() < 0.82);
      if (random() < (weekend ? 0.5 : 0.18)) starts.push(25.2 + random() * 2);
      const marathon = day.getMonth() === 10 && day.getDate() === 14;
      if (marathon) starts.push(15.5);
      for (const start of starts) {
        let t = day.getTime() + (start + random() * 0.9) * 3600000;
        const count = marathon && start === 15.5 ? 1040 : Math.round(20 + random() ** 2 * (weekend ? 190 : 130));
        for (let i = 0; i < count; i++) {
          t += (2 + random() ** 3 * 62) * 1000;
          const date = stamp(t);
          watch.push({ Date: date, Link: 'https://www.tiktokv.com/share/video/0/' });
          if (random() < 0.035) likes.push({ date, link: 'https://www.tiktokv.com/share/video/0/' });
          if (random() < 0.004) comments.push({ date, comment: pick(phrases) });
          if (random() < 0.005) searches.push({ Date: date, SearchTerm: pick(terms) });
          if (random() < 0.006) shares.push({ Date: date, Method: 'chat' });
          if (random() < 0.004) favorites.push({ Date: date, Link: '' });
          if (random() < 0.05) chats[pick(Object.keys(chats))].push({ Date: date, From: 'tu.cuenta', Content: '' });
        }
      }
    }
    return {
      'Profile And Settings': { 'Profile Info': { ProfileMap: { userName: 'tu.cuenta' } } },
      'Your Activity': {
        'Watch History': { VideoList: watch },
        Searches: { SearchList: searches },
        'Share History': { ShareHistoryList: shares },
      },
      'Likes and Favorites': { 'Like List': { ItemFavoriteList: likes }, 'Favorite Videos': { FavoriteVideoList: favorites } },
      Comment: { Comments: { CommentsList: comments } },
      'Direct Message': { 'Direct Messages': { ChatHistory: Object.fromEntries(Object.entries(chats).map(([k, v]) => [`Chat History with ${k}:`, v])) } },
      Post: { Posts: { VideoList: [{ Date: `${year}-10-04 21:10:00`, Likes: '3127' }, { Date: `${year}-08-11 16:02:00`, Likes: '412' }] } },
    };
  };
})(typeof window === 'undefined' ? globalThis : window);
