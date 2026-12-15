DROP POLICY IF EXISTS "Financeiro envia comprovantes" ON storage.objects;
CREATE POLICY "Financeiro envia comprovantes" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'financeiro-comprovantes' AND (
    ((storage.foldername(name))[1] = 'despesas' AND public.has_permission((select auth.uid()), 'financeiro', 'criar'::public.permission_action))
    OR ((storage.foldername(name))[1] = 'pagamentos' AND (
      public.has_permission((select auth.uid()), 'financeiro', 'pagar'::public.permission_action)
      OR public.has_permission((select auth.uid()), 'financeiro', 'criar'::public.permission_action)))
  )
);