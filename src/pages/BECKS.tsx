import ChoiceQuestionnaire from "../components/ChoiceQuestionnaire";
import BECKS_ITEMS, { type Item } from "../data/BECKSItems";
import { submitBecksForm } from "../api/formsFrontend";

const titleOf = (item: Item) => item.prompt;

const BECKS = () => (
  <ChoiceQuestionnaire questionnaire="BECKS" items={BECKS_ITEMS} titleOf={titleOf} submitFn={submitBecksForm} />
);

export default BECKS;
