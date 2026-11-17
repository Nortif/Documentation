import { LanguagePicker } from '@/components/language-picker';
import errors from '@/api/errors.json';

/**
 * https://docs.nortif.com/api/errors/<code> is the `type` of every Nortif Control API error. It opens
 * the error code on the reference in the visitor's language.
 */
export function generateStaticParams() {
  return errors.codes.map((code) => ({ code }));
}

export default async function ErrorType(props: PageProps<'/api/errors/[code]'>) {
  const { code } = await props.params;
  return <LanguagePicker target={`/interfaces/control-api/errors#${code}`} />;
}
