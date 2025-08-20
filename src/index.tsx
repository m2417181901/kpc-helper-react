import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootEl = document.getElementById('root');
const head = document.getElementsByTagName('head')[0];
const link = document.createElement('link');
const title = document.getElementsByTagName('title')[0];
title.textContent = 'King Design AI';
link.rel = 'icon';
link.href = 'https://design.ksyun.com/imgs/favicon.ico';
head.appendChild(link);
if (rootEl) {
  const root = ReactDOM.createRoot(rootEl);
  root.render(
      <App />
  );
}
