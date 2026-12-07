import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createSchema, createYoga } from "graphql-yoga";
import { resolvers } from "./resolvers.js";

const typeDefs = readFileSync(new URL("./schema.graphql", import.meta.url), "utf8");

const yoga = createYoga({
  schema: createSchema({ typeDefs, resolvers }),
  graphiql: {
    defaultQuery: /* GraphQL */ `# Un solo viaje para todo: recorre el grafo hasta donde te haga falta
query {
  usuario(id: "1") {
    nombre
    publicaciones {
      titulo
      comentarios {
        texto
        autor { nombre }
      }
    }
  }
}`,
  },
});

const PORT = Number(process.env.PORT ?? 4000);
createServer(yoga).listen(PORT, () => {
  console.log(`🚀 GraphQL listo en http://localhost:${PORT}${yoga.graphqlEndpoint}`);
});
