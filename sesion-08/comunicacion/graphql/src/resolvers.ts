// 👨‍🍳 Resolvers: los «cocineros» del servidor. Cada uno sabe buscar UN dato.
import { GraphQLError } from "graphql";
import { comentarios, nuevoId, publicaciones, usuarios } from "./data.js";
import type { Comentario, Publicacion, Usuario } from "./data.js";

const buscarUsuario = (id: string) => {
  const u = usuarios.find((x) => x.id === id);
  if (!u) throw new GraphQLError(`Usuario ${id} no existe`);
  return u;
};

const buscarPublicacion = (id: string) => {
  const p = publicaciones.find((x) => x.id === id);
  if (!p) throw new GraphQLError(`Publicación ${id} no existe`);
  return p;
};

export const resolvers = {
  Query: {
    usuarios: () => usuarios,
    usuario: (_: unknown, { id }: { id: string }) => usuarios.find((u) => u.id === id) ?? null,
    publicaciones: () => publicaciones,
    publicacion: (_: unknown, { id }: { id: string }) => publicaciones.find((p) => p.id === id) ?? null,
  },

  Mutation: {
    marcarFavorita: (_: unknown, { id }: { id: string }) => {
      const p = publicaciones.find((x) => x.id === id);
      if (!p) return null;
      p.favorita = true;
      return p;
    },
    crearPublicacion: (_: unknown, args: { autorId: string; titulo: string; contenido: string }) => {
      buscarUsuario(args.autorId);
      const p: Publicacion = { id: nuevoId(), favorita: false, ...args };
      publicaciones.push(p);
      return p;
    },
    comentar: (_: unknown, args: { publicacionId: string; autorId: string; texto: string }) => {
      buscarUsuario(args.autorId);
      buscarPublicacion(args.publicacionId);
      const c: Comentario = { id: nuevoId(), ...args };
      comentarios.push(c);
      return c;
    },
  },

  // Resolvers de campo: así se recorre el grafo Usuario → Publicación → Comentario → Autor
  Usuario: {
    publicaciones: (u: Usuario) => publicaciones.filter((p) => p.autorId === u.id),
  },
  Publicacion: {
    autor: (p: Publicacion) => buscarUsuario(p.autorId),
    comentarios: (p: Publicacion) => comentarios.filter((c) => c.publicacionId === p.id),
  },
  Comentario: {
    autor: (c: Comentario) => buscarUsuario(c.autorId),
    publicacion: (c: Comentario) => buscarPublicacion(c.publicacionId),
  },
};
