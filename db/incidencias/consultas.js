// Consultas de ejemplo de la proyección de incidencias en MongoDB.
//   docker compose cp db/incidencias/consultas.js mongo-1:/tmp/consultas.js
//   docker compose exec mongo-1 mongosh --quiet "mongodb://mongo-1,mongo-2,mongo-3/incidencias?replicaSet=rs0" /tmp/consultas.js
//
// MongoDB es solo el modelo de lectura. Los hechos están en KurrentDB, en un
// stream por incidencia (incidencia-<id>), y se ven en http://localhost:2113.

// Toda consulta de un gestor filtra por gestorId. En la aplicación ese valor
// sale siempre del token.
const gestorId = 'a0000001-0000-4000-8000-000000000001';
const MS_POR_DIA = 24 * 60 * 60 * 1000;

print('1. Incidencias de un gestor, de la más reciente a la más antigua');
// El índice { gestorId: 1, creadaEn: -1 } sirve para filtrar y para ordenar.
printjson(
  db.incidencias
    .find({ gestorId }, { descripcion: 1, estado: 1, creadaEn: 1 })
    .sort({ creadaEn: -1 })
    .toArray(),
);

print('2. Cómo se resuelve esa consulta');
// IXSCAN: usa el índice. No hay etapa SORT, porque ya salen ordenadas, y lee
// tantos documentos como devuelve.
const { queryPlanner, executionStats } = db.incidencias
  .find({ gestorId })
  .sort({ creadaEn: -1 })
  .explain('executionStats');
printjson({
  etapas: [
    queryPlanner.winningPlan.stage,
    queryPlanner.winningPlan.inputStage.stage,
  ],
  indice: queryPlanner.winningPlan.inputStage.indexName,
  documentosLeidos: executionStats.totalDocsExamined,
  documentosDevueltos: executionStats.nReturned,
});

print('3. Incidencias de los últimos 30 días');
// El mismo índice acota también la fecha.
printjson(
  db.incidencias.countDocuments({
    gestorId,
    creadaEn: { $gte: new Date(Date.now() - 30 * MS_POR_DIA) },
  }),
);

print('4. Bicis con más averías de un gestor');
// $match va primero para usar el índice y agrupar solo lo suyo. El tipo deja
// fuera las estaciones llenas, que llevan la bici que no se pudo devolver.
printjson(
  db.incidencias
    .aggregate([
      { $match: { gestorId, tipo: 'AVERIA' } },
      {
        $group: {
          _id: '$bicicletaId',
          averias: { $sum: 1 },
          ultima: { $max: '$creadaEn' },
        },
      },
      { $sort: { averias: -1, ultima: -1 } },
      { $limit: 5 },
    ])
    .toArray(),
);

print('5. Nodos del replica set');
printjson(
  rs.status().members.map(({ name, stateStr }) => `${name}: ${stateStr}`),
);
