-- O envio do logo usa "upsert", que exige permissão de leitura além de inserção.
create policy logos_ler on storage.objects for select to authenticated
  using (
    bucket_id = 'logos'
    and (public.eh_admin_plataforma()
         or public.tem_perfil(((storage.foldername(name))[1])::uuid, array['diretor']::public.perfil_escola[]))
  );
