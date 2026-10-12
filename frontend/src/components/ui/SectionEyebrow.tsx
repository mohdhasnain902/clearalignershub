interface Props {
  text: string;
}

const SectionEyebrow = ({ text }: Props) => (
  <span className="font-body text-xs tracking-[0.18em] text-olive uppercase font-semibold">
    {text}
  </span>
);

export default SectionEyebrow;
