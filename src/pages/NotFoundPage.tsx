import NotFoundModal from "../components/modals/NotFoundModal";
import PageTitle from "../components/PageTitle";

export default function NotFoundPage() {
  return (
    <div className="relative min-h-screen">
      <PageTitle title="Page not found" />
      <div className="blurred">
        <h1 className="sr-only">404</h1>
      </div>

      <NotFoundModal />
    </div>
  );
}
