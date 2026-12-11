FROM node:22-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

RUN mkdir -p /app/data/uploads/resumes /app/data/uploads/payment-proofs

ENV PORT=3000
EXPOSE 3000

CMD ["node", "src/server.js"]
