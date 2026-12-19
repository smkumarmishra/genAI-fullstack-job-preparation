import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { getProfile, updatePassword, updateProfile } from "../services/auth.api";
import {
  deleteAllInterviewReports,
  deleteInterviewReport,
  deleteSelectedInterviewReports,
  getAllInterviewReports,
} from "../../interview/services/interview.api";
import "./ProfileDrawer.scss";

const emptyPasswordForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function getProfileForm(profile) {
  return {
    userName: profile?.userName || "",
    email: profile?.email || "",
    age: profile?.age ?? "",
    profession: profile?.profession || "",
  };
}

export default function ProfileDrawer({
  initialProfile,
  onClose,
  onProfileUpdated,
  onReportsDeleted,
}) {
  const initialProfileRef = useRef(initialProfile);
  const [profile, setProfile] = useState(initialProfile || null);
  const [profileForm, setProfileForm] = useState(() =>
    getProfileForm(initialProfile),
  );
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(
    initialProfile?.profileImage || "",
  );
  const [removeImage, setRemoveImage] = useState(false);
  const [profileLoading, setProfileLoading] = useState(!initialProfile);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyLoadAttempt, setHistoryLoadAttempt] = useState(0);
  const [historyError, setHistoryError] = useState("");
  const [historyNotice, setHistoryNotice] = useState("");
  const [selectedReportIds, setSelectedReportIds] = useState([]);
  const [pendingDeletion, setPendingDeletion] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [historyDeleting, setHistoryDeleting] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const [imageError, setImageError] = useState("");
  const drawerRef = useRef(null);
  const imageInputRef = useRef(null);
  const cancelDeletionRef = useRef(null);
  const navigate = useNavigate();

  const allReportsSelected =
    history.length > 0 && selectedReportIds.length === history.length;

  useEffect(() => {
    let active = true;

    if (initialProfileRef.current) {
      return () => {
        active = false;
      };
    }

    const loadProfile = async () => {
      try {
        const response = await getProfile();
        if (!active) return;

        const loadedProfile = response.profile;
        setProfileError("");
        setProfile(loadedProfile);
        setProfileForm(getProfileForm(loadedProfile));
        setImagePreview(loadedProfile.profileImage || "");
      } catch (error) {
        if (active) {
          setProfileError(
            error.response?.data?.message || "Unable to load your profile.",
          );
        }
      } finally {
        if (active) setProfileLoading(false);
      }
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  useEffect(() => {
    let active = true;

    const loadHistory = async () => {
      try {
        const response = await getAllInterviewReports();
        if (active) {
          setHistory(response.interviewReports);
          setHistoryError("");
        }
      } catch (error) {
        if (active) {
          setHistoryError(
            error.response?.data?.message ||
              "Unable to load your previous interview plans.",
          );
        }
      } finally {
        if (active) setHistoryLoading(false);
      }
    };

    loadHistory();
    return () => {
      active = false;
    };
  }, [historyLoadAttempt]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocusedElement = document.activeElement;
    document.body.style.overflow = "hidden";
    drawerRef.current?.querySelector("button")?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocusedElement?.focus();
    };
  }, []);

  useEffect(() => {
    if (pendingDeletion) cancelDeletionRef.current?.focus();
  }, [pendingDeletion]);

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      if (pendingDeletion) {
        if (!historyDeleting) setPendingDeletion(null);
        return;
      }
      if (!historyDeleting) onClose();
      return;
    }

    if (event.key !== "Tab") return;
    const focusScope = pendingDeletion
      ? drawerRef.current?.querySelector(".profile-history__confirm")
      : drawerRef.current;
    const focusableElements = focusScope?.querySelectorAll(
      'button:not([disabled]), input:not([disabled]):not([type="file"]), a[href]',
    );
    if (!focusableElements?.length) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];
    setImageError("");
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setImageError("Choose a PNG, JPEG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 1024 * 1024) {
      setImageError("Profile images must be 1 MB or smaller.");
      event.target.value = "";
      return;
    }

    setImageFile(file);
    setRemoveImage(false);

    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result || ""));
    reader.onerror = () => setImageError("Unable to read this image.");
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview("");
    setRemoveImage(true);
    setImageError("");
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileNotice("");

    const userName = profileForm.userName.trim();
    const email = profileForm.email.trim();
    const profession = profileForm.profession.trim();
    const age = String(profileForm.age).trim();

    if (userName.length < 2 || userName.length > 50) {
      setProfileError("Name must be between 2 and 50 characters.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setProfileError("Enter a valid email address.");
      return;
    }

    if (
      age &&
      (!/^\d+$/.test(age) || Number(age) < 13 || Number(age) > 120)
    ) {
      setProfileError("Age must be a whole number between 13 and 120.");
      return;
    }

    if (profession.length > 100) {
      setProfileError("Profession must be 100 characters or fewer.");
      return;
    }

    const formData = new FormData();
    formData.append("userName", userName);
    formData.append("email", email);
    formData.append("age", age);
    formData.append("profession", profession);
    if (imageFile) formData.append("profileImage", imageFile);
    if (removeImage) formData.append("removeProfileImage", "true");

    setProfileSaving(true);
    try {
      const response = await updateProfile(formData);
      setProfile(response.profile);
      setProfileForm(getProfileForm(response.profile));
      setImagePreview(response.profile.profileImage || "");
      setImageFile(null);
      setRemoveImage(false);
      setProfileNotice("Your profile has been updated.");
      onProfileUpdated(response.profile);
    } catch (error) {
      setProfileError(
        error.response?.data?.message || "Unable to update your profile.",
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordNotice("");

    if (passwordForm.newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }

    setPasswordSaving(true);
    try {
      const response = await updatePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm(emptyPasswordForm);
      setPasswordNotice(response.message);
    } catch (error) {
      setPasswordError(
        error.response?.data?.message || "Unable to update your password.",
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleOpenReport = (reportId) => {
    onClose();
    navigate(`/interview-report/${reportId}`);
  };

  const handleSelectReport = (reportId, isSelected) => {
    setSelectedReportIds((currentIds) =>
      isSelected
        ? [...new Set([...currentIds, reportId])]
        : currentIds.filter((currentId) => currentId !== reportId),
    );
  };

  const handleSelectAllReports = (isSelected) => {
    setSelectedReportIds(
      isSelected ? history.map((report) => report._id) : [],
    );
  };

  const requestSingleDeletion = (report) => {
    setDeleteError("");
    setHistoryNotice("");
    setPendingDeletion({
      mode: "single",
      reportId: report._id,
      title: report.title || "Untitled interview plan",
    });
  };

  const requestSelectedDeletion = () => {
    if (selectedReportIds.length === 0) return;

    setDeleteError("");
    setHistoryNotice("");
    setPendingDeletion(
      allReportsSelected
        ? { mode: "all" }
        : { mode: "selected", reportIds: selectedReportIds },
    );
  };

  const requestAllDeletion = () => {
    setDeleteError("");
    setHistoryNotice("");
    setPendingDeletion({ mode: "all" });
  };

  const confirmDeletion = async () => {
    if (!pendingDeletion) return;

    setHistoryDeleting(true);
    setDeleteError("");

    try {
      let deletedReportIds;
      let deletedCount;

      if (pendingDeletion.mode === "single") {
        const response = await deleteInterviewReport(
          pendingDeletion.reportId,
        );
        deletedReportIds = [pendingDeletion.reportId];
        deletedCount = response.deletedCount;
      } else if (pendingDeletion.mode === "all") {
        const response = await deleteAllInterviewReports();
        deletedReportIds = history.map((report) => report._id);
        deletedCount = response.deletedCount;
      } else {
        const response = await deleteSelectedInterviewReports(
          pendingDeletion.reportIds,
        );
        deletedReportIds = pendingDeletion.reportIds;
        deletedCount = response.deletedCount;
      }

      const deletedIdSet = new Set(deletedReportIds);
      setHistory((currentHistory) =>
        currentHistory.filter((report) => !deletedIdSet.has(report._id)),
      );
      setSelectedReportIds((currentIds) =>
        currentIds.filter((reportId) => !deletedIdSet.has(reportId)),
      );
      setHistoryNotice(
        `${deletedCount} interview plan${deletedCount === 1 ? "" : "s"} permanently deleted.`,
      );
      onReportsDeleted(deletedReportIds);
      setPendingDeletion(null);
    } catch (error) {
      setDeleteError(
        error.response?.data?.message ||
          "Unable to delete the selected interview history.",
      );
    } finally {
      setHistoryDeleting(false);
    }
  };

  const pendingDeletionDescription = pendingDeletion
    ? pendingDeletion.mode === "single"
      ? `Delete "${pendingDeletion.title}" permanently?`
      : pendingDeletion.mode === "all"
        ? `Delete all ${history.length} interview plans permanently?`
        : `Delete ${pendingDeletion.reportIds.length} selected interview plans permanently?`
    : "";

  return (
    <div
      className="profile-drawer-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !historyDeleting) onClose();
      }}
    >
      <aside
        ref={drawerRef}
        className="profile-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-drawer-title"
        onKeyDown={handleKeyDown}
      >
        <header className="profile-drawer__header">
          <div>
            <p className="profile-drawer__eyebrow">YOUR ACCOUNT</p>
            <h2 id="profile-drawer-title">Profile & settings</h2>
          </div>
          <button
            type="button"
            className="profile-drawer__close"
            onClick={onClose}
            disabled={historyDeleting}
            aria-label="Close profile"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m18 6-12 12M6 6l12 12" />
            </svg>
          </button>
        </header>

        {profileLoading ? (
          <div className="profile-drawer__loading" role="status">
            Loading your profile...
          </div>
        ) : profileError && !profile ? (
          <div className="profile-drawer__load-error">
            <p role="alert">{profileError}</p>
            <button
              type="button"
              className="profile-drawer__secondary-button"
              onClick={() => {
                setProfileLoading(true);
                setLoadAttempt((attempt) => attempt + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="profile-drawer__identity">
              <div className="profile-drawer__avatar">
                {imagePreview ? (
                  <img src={imagePreview} alt="Your profile" />
                ) : (
                  <span>{getInitials(profile?.userName)}</span>
                )}
              </div>
              <div className="profile-drawer__identity-copy">
                <strong>{profile?.userName}</strong>
                <span>{profile?.email}</span>
                <span className="profile-drawer__member-badge">
                  Interviewly member
                </span>
              </div>
            </div>

            <form
              className="profile-drawer__form"
              onSubmit={handleProfileSubmit}
            >
              <section className="profile-drawer__section">
                <div className="profile-drawer__section-heading">
                  <div>
                    <p className="profile-drawer__eyebrow">PERSONAL DETAILS</p>
                    <h3>Your profile</h3>
                  </div>
                </div>

                <div className="profile-drawer__image-actions">
                  <button
                    type="button"
                    className="profile-drawer__secondary-button"
                    onClick={() => imageInputRef.current?.click()}
                  >
                    Change photo
                  </button>
                  <input
                    ref={imageInputRef}
                    id="profile-image"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageChange}
                    hidden
                  />
                  {imagePreview && (
                    <button
                      type="button"
                      className="profile-drawer__text-button"
                      onClick={handleRemoveImage}
                    >
                      Remove
                    </button>
                  )}
                  <span>PNG, JPEG or WebP - up to 1 MB</span>
                </div>
                {imageError && (
                  <p className="profile-drawer__error" role="alert">
                    {imageError}
                  </p>
                )}

                <div className="profile-drawer__fields">
                  <label className="profile-drawer__field">
                    <span>Full name</span>
                    <input
                      type="text"
                      autoComplete="name"
                      maxLength={50}
                      required
                      value={profileForm.userName}
                      onChange={(event) =>
                        setProfileForm((current) => ({
                          ...current,
                          userName: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="profile-drawer__field">
                    <span>Email address</span>
                    <input
                      type="email"
                      autoComplete="email"
                      maxLength={254}
                      required
                      value={profileForm.email}
                      onChange={(event) =>
                        setProfileForm((current) => ({
                          ...current,
                          email: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <div className="profile-drawer__field-row">
                    <label className="profile-drawer__field">
                      <span>Age</span>
                      <input
                        type="number"
                        min="13"
                        max="120"
                        step="1"
                        placeholder="Optional"
                        value={profileForm.age}
                        onChange={(event) =>
                          setProfileForm((current) => ({
                            ...current,
                            age: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className="profile-drawer__field">
                      <span>Profession</span>
                      <input
                        type="text"
                        maxLength={100}
                        placeholder="e.g. Product designer"
                        value={profileForm.profession}
                        onChange={(event) =>
                          setProfileForm((current) => ({
                            ...current,
                            profession: event.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                </div>

                {profileError && (
                  <p className="profile-drawer__error" role="alert">
                    {profileError}
                  </p>
                )}
                {profileNotice && (
                  <p className="profile-drawer__success" role="status">
                    {profileNotice}
                  </p>
                )}
                <button
                  type="submit"
                  className="profile-drawer__primary-button"
                  disabled={profileSaving || Boolean(imageError)}
                >
                  {profileSaving ? "Saving profile…" : "Save profile"}
                </button>
              </section>
            </form>

            <form
              className="profile-drawer__form"
              onSubmit={handlePasswordSubmit}
            >
              <section className="profile-drawer__section profile-drawer__section--password">
                <div className="profile-drawer__section-heading">
                  <div>
                    <p className="profile-drawer__eyebrow">ACCOUNT SECURITY</p>
                    <h3>Update password</h3>
                  </div>
                  <span className="profile-drawer__lock-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <rect x="4" y="10" width="16" height="11" rx="2" />
                      <path d="M8 10V7a4 4 0 1 1 8 0v3" />
                    </svg>
                  </span>
                </div>
                <div className="profile-drawer__fields">
                  <label className="profile-drawer__field">
                    <span>Current password</span>
                    <input
                      type="password"
                      autoComplete="current-password"
                      required
                      value={passwordForm.currentPassword}
                      onChange={(event) =>
                        setPasswordForm((current) => ({
                          ...current,
                          currentPassword: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="profile-drawer__field">
                    <span>New password</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={passwordForm.newPassword}
                      onChange={(event) =>
                        setPasswordForm((current) => ({
                          ...current,
                          newPassword: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="profile-drawer__field">
                    <span>Confirm new password</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={passwordForm.confirmPassword}
                      onChange={(event) =>
                        setPasswordForm((current) => ({
                          ...current,
                          confirmPassword: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>
                {passwordError && (
                  <p className="profile-drawer__error" role="alert">
                    {passwordError}
                  </p>
                )}
                {passwordNotice && (
                  <p className="profile-drawer__success" role="status">
                    {passwordNotice}
                  </p>
                )}
                <button
                  type="submit"
                  className="profile-drawer__secondary-submit"
                  disabled={passwordSaving}
                >
                  {passwordSaving ? "Updating password…" : "Update password"}
                </button>
              </section>
            </form>

            <section className="profile-drawer__section profile-history">
              <div className="profile-drawer__section-heading">
                <div>
                  <p className="profile-drawer__eyebrow">YOUR PREPARATION</p>
                  <h3>Previous search history</h3>
                </div>
                <button
                  type="button"
                  className="profile-drawer__text-button profile-history__delete-all"
                  disabled={historyLoading || history.length === 0 || historyDeleting}
                  onClick={requestAllDeletion}
                >
                  Delete all
                </button>
              </div>

              {history.length > 0 && !historyLoading && (
                <div className="profile-history__toolbar">
                  <label className="profile-history__select-all">
                    <input
                      type="checkbox"
                      checked={allReportsSelected}
                      onChange={(event) =>
                        handleSelectAllReports(event.target.checked)
                      }
                    />
                    <span>Select all</span>
                  </label>
                  {selectedReportIds.length > 0 && (
                    <button
                      type="button"
                      className="profile-drawer__secondary-button"
                      disabled={historyDeleting}
                      onClick={requestSelectedDeletion}
                    >
                      Delete selected ({selectedReportIds.length})
                    </button>
                  )}
                </div>
              )}

              {historyLoading && (
                <p className="profile-history__message" role="status">
                  Loading your interview history...
                </p>
              )}
              {historyError && (
                <div className="profile-history__error">
                  <p role="alert">{historyError}</p>
                  <button
                    type="button"
                    className="profile-drawer__text-button"
                    onClick={() => {
                      setHistoryLoading(true);
                      setHistoryLoadAttempt((attempt) => attempt + 1);
                    }}
                  >
                    Try again
                  </button>
                </div>
              )}
              {historyNotice && (
                <p className="profile-drawer__success" role="status">
                  {historyNotice}
                </p>
              )}
              {!historyLoading &&
                !historyError &&
                history.length === 0 && (
                  <p className="profile-history__message">
                    Your previous interview plans will appear here.
                  </p>
                )}
              {!historyLoading && history.length > 0 && (
                <ul className="profile-history__list">
                  {history.map((report) => (
                    <li className="profile-history__item" key={report._id}>
                      <label className="profile-history__checkbox">
                        <input
                          type="checkbox"
                          checked={selectedReportIds.includes(report._id)}
                          onChange={(event) =>
                            handleSelectReport(
                              report._id,
                              event.target.checked,
                            )
                          }
                          aria-label={`Select ${report.title || "untitled interview plan"}`}
                        />
                      </label>
                      <button
                        type="button"
                        className="profile-history__open"
                        onClick={() => handleOpenReport(report._id)}
                      >
                        <strong>
                          {report.title || "Untitled interview plan"}
                        </strong>
                        <span>
                          {new Date(report.createdAt).toLocaleDateString()}
                          {" - Match "}
                          {report.matchScore ?? "N/A"}
                          {report.matchScore === null ||
                          report.matchScore === undefined
                            ? ""
                            : "%"}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="profile-history__delete"
                        onClick={() => requestSingleDeletion(report)}
                        disabled={historyDeleting}
                        aria-label={`Delete ${report.title || "untitled interview plan"}`}
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {pendingDeletion && (
          <div className="profile-history__confirm-backdrop">
            <section
              className="profile-history__confirm"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-history-title"
              aria-describedby="delete-history-description"
            >
              <p className="profile-drawer__eyebrow">PERMANENT ACTION</p>
              <h3 id="delete-history-title">Delete interview history?</h3>
              <p id="delete-history-description">
                {pendingDeletionDescription} This cannot be undone.
              </p>
              {deleteError && (
                <p className="profile-drawer__error" role="alert">
                  {deleteError}
                </p>
              )}
              <div className="profile-history__confirm-actions">
                <button
                  ref={cancelDeletionRef}
                  type="button"
                  className="profile-drawer__secondary-button"
                  onClick={() => setPendingDeletion(null)}
                  disabled={historyDeleting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="profile-history__confirm-delete"
                  onClick={confirmDeletion}
                  disabled={historyDeleting}
                >
                  {historyDeleting ? "Deleting..." : "Delete permanently"}
                </button>
              </div>
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}
