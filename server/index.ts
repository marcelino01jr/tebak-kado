import { resolve } from 'node:path';
import express from 'express';
import { createGiftApi } from './giftApi.ts';

const { app, close } = createGiftApi();
app.use(express.static(resolve('dist')));

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Tebak Kado LDR berjalan di port ${port}`);
});
server.once('close', close);
