import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "../components/AppIcon";
import {
  ActionButton,
  InputField,
  ScreenHeader,
  StatusPill,
  ToggleSwitch,
} from "../components/ui/Primitives";
import { apiClient } from "../config/api";
import { colors, layout, typography } from "../theme/colors";

interface TrustedContact {
  _id: string;
  name: string;
  phone: string;
  email: string;
  relationship: string;
  notifyOnEmergency: boolean;
  canViewLiveLocation: boolean;
  isVerified: boolean;
}

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "?";

export const TrustedContactsScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [relationship, setRelationship] = useState("");
  const [saving, setSaving] = useState(false);

  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  const fetchContacts = async () => {
    try {
      const { data } = await apiClient.get("/api/contacts");
      setContacts(data.contacts || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setPhone("");
    setEmail("");
    setRelationship("");
    setShowForm(false);
  };

  const handleOpenEdit = (contact: TrustedContact) => {
    setEditingId(contact._id);
    setName(contact.name);
    setPhone(contact.phone);
    setEmail(contact.email || "");
    setRelationship(contact.relationship || "");
    setShowForm(true);
  };

  const handleSaveContact = async () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert("Missing Fields", "Name and phone number are required.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        relationship: relationship.trim(),
      };
      if (editingId) {
        await apiClient.put(`/api/contacts/${editingId}`, payload);
      } else {
        await apiClient.post("/api/contacts", payload);
      }
      resetForm();
      await fetchContacts();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not save contact.";
      Alert.alert("Error", msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleField = async (
    contact: TrustedContact,
    field: "notifyOnEmergency" | "canViewLiveLocation",
    value: boolean
  ) => {
    setContacts((prev) =>
      prev.map((c) => (c._id === contact._id ? { ...c, [field]: value } : c))
    );
    try {
      await apiClient.put(`/api/contacts/${contact._id}`, { [field]: value });
    } catch {
      await fetchContacts();
    }
  };

  const handleDelete = (contact: TrustedContact) => {
    Alert.alert("Remove Contact?", `Remove ${contact.name} from your trusted circle?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await apiClient.delete(`/api/contacts/${contact._id}`);
          await fetchContacts();
        },
      },
    ]);
  };

  const handleRequestVerify = async (contact: TrustedContact) => {
    try {
      const { data } = await apiClient.post(`/api/contacts/${contact._id}/request-verification`);
      setVerifyingId(contact._id);
      setOtpCode("");
      setVerifyNotice(
        data.devCode ? `Dev code for ${contact.name}: ${data.devCode}` : data.message
      );
    } catch {
      Alert.alert("Error", "Could not start contact verification.");
    }
  };

  const handleSubmitOtp = async (contactId: string) => {
    if (!otpCode.trim()) return;
    try {
      await apiClient.post(`/api/contacts/${contactId}/verify`, { code: otpCode.trim() });
      setVerifyingId(null);
      setOtpCode("");
      setVerifyNotice(null);
      await fetchContacts();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Invalid verification code.";
      Alert.alert("Verification Failed", msg);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 14 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader
        eyebrow="NAVI • TRUSTED CIRCLE"
        title="Your Circle"
        subtitle="People alerted during SOS and allowed to view live tracking"
        right={
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.addBtn, showForm && styles.addBtnOpen]}
            onPress={() => (showForm ? resetForm() : setShowForm(true))}
          >
            {!showForm && <AppIcon name="plus" color={colors.primaryText} size={14} />}
            <Text style={[styles.addBtnText, showForm && styles.addBtnTextOpen]}>
              {showForm ? "Cancel" : "Add"}
            </Text>
          </TouchableOpacity>
        }
      />

      {verifyNotice && (
        <View style={styles.noticePill}>
          <AppIcon name="shield" color={colors.info} size={16} />
          <Text style={styles.noticeText}>{verifyNotice}</Text>
        </View>
      )}

      {showForm && (
        <View style={styles.formPanel}>
          <Text style={typography.eyebrow}>
            {editingId ? "EDIT TRUSTED CONTACT" : "NEW TRUSTED CONTACT"}
          </Text>

          <InputField
            label="Full Name *"
            placeholder="e.g. Ananya Rao"
            value={name}
            onChangeText={setName}
            containerStyle={{ marginTop: 12 }}
          />
          <InputField
            label="Phone Number *"
            placeholder="+91 98765 43210"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
          <InputField
            label="Email"
            placeholder="For live emergency map links"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
          <InputField
            label="Relationship"
            placeholder="e.g. Parent, Partner, Roommate"
            value={relationship}
            onChangeText={setRelationship}
          />

          <ActionButton
            title={editingId ? "Update Contact" : "Add to Circle"}
            variant="primary"
            loading={saving}
            onPress={handleSaveContact}
            style={{ marginTop: 4 }}
          />
        </View>
      )}

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
      ) : contacts.length === 0 ? (
        <View style={styles.emptyPanel}>
          <View style={styles.emptyIcon}>
            <AppIcon name="contacts" color={colors.primary} size={22} />
          </View>
          <Text style={styles.emptyTitle}>No contacts in your circle yet</Text>
          <Text style={styles.emptySub}>
            Add at least one trusted contact so NAVI can notify them during SOS emergencies.
          </Text>
        </View>
      ) : (
        contacts.map((c) => (
          <View key={c._id} style={styles.contactCard}>
            <View style={styles.cardHeader}>
              <View style={[styles.avatar, c.isVerified && styles.avatarVerified]}>
                <Text style={[styles.avatarText, c.isVerified && styles.avatarTextVerified]}>
                  {getInitials(c.name)}
                </Text>
              </View>

              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.contactName} numberOfLines={1}>
                    {c.name}
                  </Text>
                  {c.relationship ? (
                    <Text style={styles.relTag}>{c.relationship}</Text>
                  ) : null}
                </View>
                <Text style={styles.contactMeta} numberOfLines={1}>
                  {c.phone}
                  {c.email ? ` • ${c.email}` : ""}
                </Text>
              </View>

              <StatusPill
                label={c.isVerified ? "VERIFIED" : "PENDING"}
                tone={c.isVerified ? "beacon" : "neutral"}
                dot={c.isVerified}
              />
            </View>

            <View style={styles.permissionsWrap}>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Emergency Alerts</Text>
                <ToggleSwitch
                  value={c.notifyOnEmergency}
                  onValueChange={(val) => handleToggleField(c, "notifyOnEmergency", val)}
                />
              </View>
              <View style={styles.hairline} />
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Live Location Access</Text>
                <ToggleSwitch
                  value={c.canViewLiveLocation !== false}
                  onValueChange={(val) => handleToggleField(c, "canViewLiveLocation", val)}
                />
              </View>
            </View>

            {verifyingId === c._id && (
              <View style={styles.otpRow}>
                <InputField
                  placeholder="6-digit code"
                  keyboardType="number-pad"
                  value={otpCode}
                  onChangeText={setOtpCode}
                  containerStyle={{ flex: 1 }}
                />
                <ActionButton
                  title="Verify"
                  variant="beacon"
                  onPress={() => handleSubmitOtp(c._id)}
                  style={{ paddingHorizontal: 16 }}
                />
              </View>
            )}

            <View style={styles.footerActions}>
              <TouchableOpacity activeOpacity={0.7} onPress={() => handleOpenEdit(c)}>
                <Text style={styles.actionText}>Edit</Text>
              </TouchableOpacity>
              {!c.isVerified && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => handleRequestVerify(c)}
                >
                  <Text style={styles.actionVerify}>Send Verification</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                activeOpacity={0.7}
                style={{ marginLeft: "auto" }}
                onPress={() => handleDelete(c)}
              >
                <Text style={styles.actionRemove}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: layout.screenPadding, paddingBottom: 34, gap: 14 },

  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.primary,
    borderRadius: layout.radiusPill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addBtnOpen: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  addBtnText: {
    color: colors.primaryText,
    fontSize: 13,
    fontWeight: "800",
  },
  addBtnTextOpen: {
    color: colors.text,
  },

  noticePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.infoSoft,
    borderColor: colors.infoBorder,
    borderWidth: 1,
    borderRadius: layout.radiusMedium,
    padding: 13,
  },
  noticeText: { color: colors.info, fontSize: 12, fontWeight: "700", flex: 1 },

  formPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 18,
    gap: 12,
  },

  emptyPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 28,
    alignItems: "center",
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: "800" },
  emptySub: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 6,
  },

  contactCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 16,
    gap: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarVerified: {
    backgroundColor: colors.beaconSoft,
    borderColor: colors.beaconBorder,
  },
  avatarText: { color: colors.text, fontSize: 14, fontWeight: "800" },
  avatarTextVerified: { color: colors.beacon },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  contactName: { color: colors.text, fontSize: 16, fontWeight: "800", flexShrink: 1 },
  relTag: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: "600",
    backgroundColor: colors.inset,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  contactMeta: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },

  permissionsWrap: {
    backgroundColor: colors.inset,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radiusMedium,
    paddingHorizontal: 14,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
  switchLabel: { color: colors.text, fontSize: 13, fontWeight: "600" },
  hairline: { height: 1, backgroundColor: colors.border },

  otpRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  footerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingTop: 2,
  },
  actionText: { color: colors.primary, fontSize: 13, fontWeight: "700" },
  actionVerify: { color: colors.beacon, fontSize: 13, fontWeight: "700" },
  actionRemove: { color: colors.danger, fontSize: 13, fontWeight: "700" },
});
