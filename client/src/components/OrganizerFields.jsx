// The "apply to be an organizer" fields, shared by sign-up and the Become an organizer page
export default function OrganizerFields({ value, onChange }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  return (
    <>
      <label>
        Organization / club name
        <input value={value.organization} onChange={set("organization")} required maxLength={120} />
      </label>
      <label>
        Phone number
        <input type="tel" value={value.phone} onChange={set("phone")} required maxLength={30} placeholder="+91 98765 43210" />
        <span className="hint">The admin may call to verify you.</span>
      </label>
      <label>
        What events do you organize?
        <textarea
          rows={3}
          value={value.message}
          onChange={set("message")}
          required
          maxLength={1000}
          placeholder="e.g. College music fest every year, around 2,000 people"
        />
      </label>
    </>
  );
}

export const emptyApplication = { organization: "", phone: "", message: "" };
