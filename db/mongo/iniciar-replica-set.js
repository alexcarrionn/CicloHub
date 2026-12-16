// Inicia el replica set rs0 con los tres nodos de MongoDB. Lo ejecuta el
// servicio mongo-init de Docker Compose. Si el replica set ya está iniciado
// (por ejemplo, al reiniciar el entorno sin borrar los volúmenes), no hace nada.
try {
  rs.status();
  print('El replica set rs0 ya estaba iniciado');
} catch (error) {
  rs.initiate({
    _id: 'rs0',
    members: [
      { _id: 0, host: 'mongo-1:27017' },
      { _id: 1, host: 'mongo-2:27017' },
      { _id: 2, host: 'mongo-3:27017' },
    ],
  });
  print('Replica set rs0 iniciado');
}
