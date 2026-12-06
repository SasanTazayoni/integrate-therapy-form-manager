export const APP_NAME = "Integrate Therapy";

export default function PageTitle({ title }: { title: string }) {
  return <title>{`${title} | ${APP_NAME}`}</title>;
}
