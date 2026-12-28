FROM node:22-slim

WORKDIR /app

COPY --chown=node:node package.json package-lock.json ./
RUN chown node:node /app

USER node
RUN npm install

COPY --chown=node:node . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["npm", "start"]
