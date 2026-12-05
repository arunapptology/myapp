FROM node:20-alpine
WORKDIR /app
 
# Pehle sirf package files copy: dependencies ka layer cache ho jata hai (build fast)
COPY package*.json ./
RUN npm ci --omit=dev
 
COPY src ./src
 
ENV NODE_ENV=production
EXPOSE 5000
USER node
CMD ["node", "src/index.js"]