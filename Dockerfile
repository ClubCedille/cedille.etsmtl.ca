FROM floryn90/hugo:0.170.0 AS build

WORKDIR /src

COPY --chown=hugo:hugo . .

RUN hugo

FROM nginx:1.21.6-alpine
COPY --from=build /src/public/ /usr/share/nginx/html

CMD ["nginx", "-g", "daemon off;"]
