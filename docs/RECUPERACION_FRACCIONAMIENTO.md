# Recuperación de fracciones — revisión antes de producción

Caso reportado: UL-0332 → UL-0333, 100 reflectores, orden OUT-2026-0016.
No se inspeccionó ni editó esa base. El escenario se reproduce con datos sintéticos.

## Operación nueva

Mapa → Piso ingreso → Unidades logísticas → **Resolver ubicación / retiro**.
Elegir almacenamiento final, o una orden abierta del mismo cliente y confirmar el traslado físico.
No repetir el fraccionamiento. La UL y todo su contenido existente se mueven juntos.

La migración 0019 incorpora una RPC atómica con bloqueo de filas, valida usuario/cliente/estado,
conserva producto, lote, cantidad y unidad de medida y evita sumar otra recepción física.
Hacia retiro registra preparación, marca contenido en piso retiro y agrega una línea preparada.
No factura ubicación ni carga en esta preparación. Hacia almacenamiento final aplica la regla
preexistente de facturar una ubicación física real, vinculándola a su movimiento. No se factura
si la operación falla o se vuelve a enviar la misma recuperación.

El fraccionamiento exige elegir destino explícito; permite rack y piso guardado como origen/destino.
Se rechaza una UL no disponible/comprometida en orden activa, cantidades no válidas y líneas repetidas.
El trigger de inserción de líneas de retiro vuelve a verificar UL y orden bajo bloqueo.
No se cambian los roles, ni las reglas de facturación de carga, ni se realiza backfill.

## Validación y salida

1. Revisar PR y migración 0019. Verificar versión SQL instalada y respaldo del entorno real.
2. Probar con Supabase **local** o base aislada de pruebas, nunca producción:
   `npm run test:unit`, `npm run typecheck`, `npm run build`, `npm run test:integration`.
   Los tests de integración utilizan fixtures con escrituras y borrados; el setup rechaza URL no loopback.
3. Probar manualmente el flujo de fracción de 100, recuperación, ubicación y retiro, cliente incorrecto,
   override y reintentos, y confirmar conservación de cantidades y facturación.
4. Aplicar 0019 únicamente con aprobación, antes de publicar la interfaz compatible.
5. Para el caso real verificar UL-0333, contenido, orden cliente, existencia de líneas y ubicación física.
   Después de autorizar el despliegue, recuperar desde interfaz, nunca con un nuevo split.

## Limitaciones y pendientes

- La unidad hija aún hereda el tipo físico del padre. La carga se factura por UL según ese tipo.
  Caso 5 cajas de un pallet: no decidir automáticamente si debe facturarse 1 UL o 5 cajas.
  Confirmar regla y corregir representación/facturación antes de confirmar una salida con tipo incorrecto.
- Fraccionar desde la propia orden de retiro (segunda etapa) no está incluido.
- La ubicación de UL de clasificación (sin parent_logistic_unit_id) sigue usando el flujo anterior.
- No se modifica la lógica general de cancelación / movimiento interno concurrente de órdenes.
- El historial de migraciones anterior contiene un error al instalar 0016b desde cero (una política
  referencia client_id en tabla sin esa columna). Debe revisarse aparte; no implica que producción
  tenga ese error ni que el portal esté roto. No se aplica ni modifica esa migración en este PR.
