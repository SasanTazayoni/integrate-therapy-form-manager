import ChoiceQuestionnaire from "../components/ChoiceQuestionnaire";
import BURNS_ITEMS, { type Item } from "../data/BURNSItems";
import { submitBurnsForm } from "../api/formsFrontend";

const titleOf = (item: Item) => `${item.id}: ${item.text}`;

const BURNS = () => (
  <ChoiceQuestionnaire questionnaire="BURNS" items={BURNS_ITEMS} titleOf={titleOf} submitFn={submitBurnsForm} />
);

export default BURNS;
