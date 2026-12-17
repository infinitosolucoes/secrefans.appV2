import { Button } from "@/components/ui";
import { Field, Options, Select, panel, title, Hidden, input } from "./ui";
import { manage } from "./actions";
import { regions, categories, type Business, today } from "./model";
const accept = "image/png,image/jpeg,image/webp";
export function Profile({ b }: { b: Business | null }) {
  return (
    <form action={manage} className={panel}>
      <Hidden op="profile" />
      <h2 className={title}>{b ? "Editar empresa" : "Cadastrar loja ou anunciante"}</h2>
      <p>
        Os dados comerciais e documentos passam pela equipe. Alterações retiram a vitrine e anúncios
        do ar até nova aprovação.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Responsável e telefone de contato" name="contact" defaultValue={b?.contact} />
        <Field label="Razão social" name="legal" defaultValue={b?.legal} />
        <Field label="CNPJ numérico" name="cnpj" defaultValue={b?.cnpj} readOnly={!!b?.customer} />
        <Field label="Nome fantasia" name="name" maxLength={70} defaultValue={b?.name} />
        <Field
          label="Endereço da vitrine · letras minúsculas, números ou hífen"
          name="slug"
          pattern="[a-z0-9\-]{3,48}"
          defaultValue={b?.slug}
        />
        <Select label="Segmento" name="category" value={b?.category}>
          <Options items={categories} />
        </Select>
        <Select label="Estado" name="region" value={b?.region}>
          <Options items={regions} />
        </Select>
        <Field
          label="WhatsApp público · 55 + DDD + número"
          name="phone"
          pattern="55[0-9]{10,11}"
          defaultValue={b?.phone}
        />
        <Field
          label="Site HTTPS (opcional)"
          name="site"
          type="url"
          required={false}
          defaultValue={b?.site}
        />
        <Field
          label="Comprovante do CNPJ · PDF ou imagem até 900 KB"
          name="document"
          type="file"
          accept={accept + ",application/pdf"}
          required={!b}
        />
        <Field
          label="Logotipo · até 900 KB"
          name="logo"
          type="file"
          accept={accept}
          required={false}
        />
        <Field
          label="Capa · até 900 KB"
          name="cover"
          type="file"
          accept={accept}
          required={false}
        />
      </div>
      <textarea
        className={input}
        name="bio"
        maxLength={600}
        placeholder="Cidade, atendimento, redes sociais e descrição da marca"
        defaultValue={b?.bio}
      />
      <label className="block">
        <input type="checkbox" name="storefront" defaultChecked={b?.storefront} /> Publicar uma
        vitrine no Shopping após aprovação
      </label>
      <label className="block">
        <input required type="checkbox" name="terms" /> Represento a empresa e autorizo a
        verificação. Sou responsável pelas ofertas, direitos das imagens, vendas e entregas. Aceito
        a moderação e a identificação de conteúdo patrocinado.
      </label>
      <Button type="submit">Enviar para verificação</Button>
    </form>
  );
}
export function ItemForm({ coupon }: { coupon: boolean }) {
  return (
    <form action={manage} className={panel}>
      <Hidden op="item" />
      <input type="hidden" name="kind" value={coupon ? "coupon" : "product"} />
      <h3 className={title}>{coupon ? "Novo cupom" : "Novo produto"}</h3>
      <Field name="title" label="Título" />
      <Field name="description" label="Descrição e condições" />
      {coupon ? (
        <Field name="code" label="Código" />
      ) : (
        <Field name="price" label="Preço em centavos" type="number" min={1} />
      )}
      <Field name="ends" label="Válido até" type="date" min={today()} required={coupon} />
      <Field name="url" label="Link no domínio cadastrado (opcional)" type="url" required={false} />
      <Field
        name="image"
        label="Imagem · até 900 KB"
        type="file"
        accept={accept}
        required={false}
      />
      <Button type="submit">Adicionar à vitrine</Button>
    </form>
  );
}
