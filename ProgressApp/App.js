import React, { useEffect, useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Keyboard,
} from "react-native";

import {
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import { Ionicons } from "@expo/vector-icons";

import AsyncStorage from
  "@react-native-async-storage/async-storage";

import * as ImagePicker from "expo-image-picker";

import Svg, {
  Path,
  Circle,
  Line,
  Text as SvgText,
  Defs,
  LinearGradient,
  Stop,
  Rect,
  G,
} from "react-native-svg";

// ==========================================
// APP COLOURS
// ==========================================

const COLORS = {
  background: "#F8F9FE",
  white: "#FFFFFF",
  blue: "#3978F6",
  lightBlue: "#E2ECFF",
  selectedBlue: "#D6E5FF",
  text: "#111827",
  secondary: "#667085",
  placeholder: "#939BAE",
  input: "#F1F3FA",
  green: "#20B56A",
  orange: "#FF983D",
  border: "#E9EDF5",
};

const STORAGE_KEY = "daily_progress_records_v1";

const PERIODS = [
  "This Week",
  "This Month",
  "All Time",
];

const SUGGESTIONS = {
  1: "Start with one small achievable goal tomorrow.",
  2: "Remove distractions and focus on one important task.",
  3: "Break your goals into smaller, manageable steps.",
  4: "Try focusing on fewer tasks tomorrow.",
  5: "Great work! Keep building your positive habits.",
};

// ==========================================
// DATE FUNCTIONS
// ==========================================

function dateKey(date = new Date()) {
  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function fromDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);

  return new Date(year, month - 1, day, 12);
}

function shiftDay(date, amount) {
  const result = new Date(date);

  result.setDate(result.getDate() + amount);

  return result;
}

function displayTime(value) {
  const date = new Date(value);

  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (dateKey(date) === dateKey()) {
    return `Today, ${time}`;
  }

  return (
    date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }) + `, ${time}`
  );
}

// ==========================================
// STREAK CALCULATION
// ==========================================

function calculateStreaks(records) {
  const dates = [
    ...new Set(records.map((item) => item.date)),
  ].sort();

  const savedDates = new Set(dates);

  let current = 0;

  let cursor = new Date();

  // Keep yesterday's streak until today ends.
  if (!savedDates.has(dateKey(cursor))) {
    cursor = shiftDay(cursor, -1);
  }

  while (savedDates.has(dateKey(cursor))) {
    current += 1;
    cursor = shiftDay(cursor, -1);
  }

  let best = 0;
  let running = 0;
  let previous = null;

  dates.forEach((key) => {
    const date = fromDateKey(key);

    if (
      previous &&
      dateKey(shiftDay(previous, 1)) === key
    ) {
      running += 1;
    } else {
      running = 1;
    }

    best = Math.max(best, running);

    previous = date;
  });

  return { current, best };
}

// ==========================================
// CREATE GRAPH DATA
// ==========================================

function makeChartData(records, period) {
  const today = new Date();

  const byDate = new Map(
    records.map((record) => [
      record.date,
      record.rating * 20,
    ])
  );

  // WEEKLY DATA
  if (period === "This Week") {
    const weekday = (today.getDay() + 6) % 7;

    const monday = shiftDay(today, -weekday);

    const labels = [
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ];

    return labels.map((label, index) => {
      const date = shiftDay(monday, index);

      return {
        label,
        value: byDate.get(dateKey(date)) ?? null,
      };
    });
  }

  // MONTHLY DATA
  if (period === "This Month") {
    const year = today.getFullYear();
    const month = today.getMonth();

    const totalDays = new Date(
      year,
      month + 1,
      0
    ).getDate();

    return Array.from(
      { length: totalDays },
      (_, index) => {
        const date = new Date(
          year,
          month,
          index + 1
        );

        return {
          label:
            index === 0 || (index + 1) % 5 === 0
              ? String(index + 1)
              : "",
          value: byDate.get(dateKey(date)) ?? null,
        };
      }
    );
  }

  // ALL-TIME MONTHLY AVERAGES
  const months = {};

  records.forEach((record) => {
    const month = record.date.slice(0, 7);

    if (!months[month]) {
      months[month] = [];
    }

    months[month].push(record.rating * 20);
  });

  const monthKeys = Object.keys(months).sort();

  const labelInterval = Math.max(
    1,
    Math.ceil(monthKeys.length / 5)
  );

  return monthKeys.map((key, index) => {
    const values = months[key];

    const average =
      values.reduce((sum, value) => sum + value, 0) /
      values.length;

    return {
      label:
        index % labelInterval === 0
          ? `${key.slice(5)}/${key.slice(2, 4)}`
          : "",
      value: Math.round(average),
    };
  });
}

// ==========================================
// PROGRESS GRAPH COMPONENT
// ==========================================

function ProgressChart({ records, period }) {
  const [selected, setSelected] = useState(null);

  const data = makeChartData(records, period);

  const width = 350;
  const height = 195;

  const left = 42;
  const right = 18;
  const top = 38;
  const bottom = 160;

  const graphWidth = width - left - right;

  const points = data
    .map((item, index) => ({
      ...item,
      index,
      x:
        data.length === 1
          ? left + graphWidth / 2
          : left +
            (index * graphWidth) /
              Math.max(1, data.length - 1),
      y:
        item.value === null
          ? null
          : bottom -
            (item.value / 100) * (bottom - top),
    }))
    .filter((point) => point.value !== null);

  const active =
    points.find((point) => point.index === selected) ||
    points[points.length - 1];

  const linePath = points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`
    )
    .join(" ");

  const areaPath =
    points.length > 1
      ? `${linePath}
         L ${points[points.length - 1].x} ${bottom}
         L ${points[0].x} ${bottom} Z`
      : "";

  return (
    <View style={styles.graphContainer}>

      <Svg
        width="100%"
        height={205}
        viewBox={`0 0 ${width} ${height}`}
      >

        <Defs>
          <LinearGradient
            id="area"
            x1="0%"
            y1="0%"
            x2="0%"
            y2="100%"
          >
            <Stop
              offset="0%"
              stopColor={COLORS.blue}
              stopOpacity={0.28}
            />

            <Stop
              offset="100%"
              stopColor={COLORS.blue}
              stopOpacity={0.025}
            />
          </LinearGradient>
        </Defs>

        {/* Horizontal grid lines */}

        {[0, 50, 100].map((value) => {
          const y =
            bottom -
            (value / 100) * (bottom - top);

          return (
            <G key={value}>

              <Line
                x1={left}
                x2={width - right}
                y1={y}
                y2={y}
                stroke="#E1E6F0"
                strokeWidth={1}
                strokeDasharray="4 4"
              />

              <SvgText
                x={34}
                y={y + 4}
                fontSize={11}
                fill={COLORS.secondary}
                textAnchor="end"
              >
                {`${value}%`}
              </SvgText>

            </G>
          );
        })}

        {/* Horizontal axis labels */}

        {data.map((item, index) => {
          const x =
            data.length === 1
              ? left + graphWidth / 2
              : left +
                (index * graphWidth) /
                  Math.max(1, data.length - 1);

          if (!item.label) return null;

          return (
            <G key={index}>

              <Line
                x1={x}
                x2={x}
                y1={top}
                y2={bottom}
                stroke="#EEF1F7"
                strokeWidth={1}
                strokeDasharray="3 4"
              />

              <SvgText
                x={x}
                y={182}
                fill={COLORS.secondary}
                fontSize={11}
                textAnchor="middle"
              >
                {item.label}
              </SvgText>

            </G>
          );
        })}

        {/* Blue gradient */}

        {areaPath !== "" && (
          <Path
            d={areaPath}
            fill="url(#area)"
          />
        )}

        {/* Progress line */}

        {points.length > 1 && (
          <Path
            d={linePath}
            stroke={COLORS.blue}
            strokeWidth={3}
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Interactive points */}

        {points.map((point) => (
          <G key={point.index}>

            <Circle
              cx={point.x}
              cy={point.y}
              r={
                active?.index === point.index
                  ? 7
                  : 4
              }
              fill={
                active?.index === point.index
                  ? COLORS.blue
                  : COLORS.white
              }
              stroke={COLORS.blue}
              strokeWidth={3}
            />

            <Circle
              cx={point.x}
              cy={point.y}
              r={12}
              fill="transparent"
              onPress={() => setSelected(point.index)}
            />

          </G>
        ))}

        {/* Selected percentage */}

        {active && (
          <G>

            <Rect
              x={Math.min(
                width - 52,
                Math.max(0, active.x - 25)
              )}
              y={active.y - 35}
              width={50}
              height={23}
              rx={8}
              fill={COLORS.blue}
            />

            <SvgText
              x={
                Math.min(
                  width - 52,
                  Math.max(0, active.x - 25)
                ) + 25
              }
              y={active.y - 19}
              fill="white"
              fontSize={12}
              fontWeight="bold"
              textAnchor="middle"
            >
              {`${active.value}%`}
            </SvgText>

          </G>
        )}

        {points.length === 0 && (
          <SvgText
            x={190}
            y={92}
            fontSize={13}
            fill={COLORS.secondary}
            textAnchor="middle"
          >
            No check-ins yet
          </SvgText>
        )}

      </Svg>

    </View>
  );
}

// ==========================================
// MAIN APPLICATION
// ==========================================

export default function App() {
  return (
    <SafeAreaProvider>
      <ProgressDashboard />
    </SafeAreaProvider>
  );
}

function ProgressDashboard() {
  const [period, setPeriod] = useState("This Week");

  const [records, setRecords] = useState([]);

  const [accomplishment, setAccomplishment] =
    useState("");

  const [rating, setRating] = useState(4);

  const [obstacle, setObstacle] = useState("");

  const [photo, setPhoto] = useState(null);

  const [expanded, setExpanded] = useState(false);

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");

  const [loadError, setLoadError] = useState(false);

  const scrollRef = React.useRef(null);

  const [checkInY, setCheckInY] = useState(0);

  const streaks = calculateStreaks(records);

  const todayRecord = records.find(
    (record) => record.date === dateKey()
  );

  // ========================================
  // LOAD SAVED RECORDS
  // ========================================

  useEffect(() => {
    loadRecords();
  }, []);

  async function loadRecords() {
    setLoading(true);
    setLoadError(false);

    try {
      const saved =
        await AsyncStorage.getItem(STORAGE_KEY);

      const data = saved ? JSON.parse(saved) : [];

      if (!Array.isArray(data)) {
        throw new Error("Invalid record format");
      }

      setRecords(data);

      const today = data.find(
        (item) => item.date === dateKey()
      );

      if (today) {
        setAccomplishment(today.accomplishment);
        setRating(today.rating);
        setObstacle(today.obstacle);
        setPhoto(today.photo);
      }

    } catch (error) {
      setLoadError(true);

      setMessage(
        "Unable to load records. Please retry."
      );

    } finally {
      setLoading(false);
    }
  }

  // ========================================
  // SELECT PHOTO
  // ========================================

  async function selectPhoto() {
    try {
      if (Platform.OS !== "web") {
        const permission =
          await ImagePicker
            .requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
          setMessage(
            "Please allow access to your photo library."
          );

          return;
        }
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.5,
          base64: Platform.OS === "web",
        });

      if (!result.canceled) {
        const asset = result.assets[0];

        if (Platform.OS === "web") {
          if (!asset.base64) {
            setMessage("Could not read this photo.");
            return;
          }

          const imageData =
            `data:image/jpeg;base64,${asset.base64}`;

          setPhoto(imageData);
        } else {
          setPhoto(asset.uri);
        }

        setMessage("");
      }

    } catch (error) {
      setMessage("Unable to open the photo library.");
    }
  }

  // ========================================
  // SAVE CHECK-IN
  // ========================================

  async function completeCheckIn() {
    if (saving || loading || loadError) return;

    if (!accomplishment.trim()) {
      setMessage(
        "Please enter what you accomplished today."
      );

      return;
    }

    Keyboard.dismiss();

    setSaving(true);
    setMessage("");

    let newFile = null;

    try {
      const now = new Date();

      let savedPhoto = photo;

      // Native iOS and Android photo storage.
      // Skip native file operations on web.

      if (
        photo &&
        Platform.OS !== "web" &&
        photo !== todayRecord?.photo
      ) {
        const { File, Paths } =
          require("expo-file-system");

        const source = new File(photo);

        const destination = new File(
          Paths.document,
          `progress_${Date.now()}${
            source.extension || ".jpg"
          }`
        );

        newFile = destination;

        source.copy(destination);

        savedPhoto = destination.uri;
      }

      const record = {
        date: dateKey(now),
        createdAt: now.toISOString(),
        accomplishment: accomplishment.trim(),
        rating,
        obstacle: obstacle.trim(),
        photo: savedPhoto,
      };

      const updatedRecords = [
        record,
        ...records.filter(
          (item) => item.date !== record.date
        ),
      ].sort((a, b) =>
        b.date.localeCompare(a.date)
      );

      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(updatedRecords)
      );

      setRecords(updatedRecords);

      setPhoto(savedPhoto);

      // Delete a replaced native photo.
      if (
        Platform.OS !== "web" &&
        todayRecord?.photo &&
        todayRecord.photo !== savedPhoto
      ) {
        try {
          const { File } =
            require("expo-file-system");

          const oldPhoto =
            new File(todayRecord.photo);

          if (oldPhoto.exists) {
            oldPhoto.delete();
          }
        } catch {
          // The check-in has already been saved.
        }
      }

      setPeriod("This Week");

      setMessage(
        "✓ Your daily check-in has been saved!"
      );

      scrollRef.current?.scrollTo({
        y: 0,
        animated: true,
      });

    } catch (error) {
      try {
        if (newFile?.exists) {
          newFile.delete();
        }
      } catch {
        // Ignore temporary file cleanup failures.
      }

      setMessage(
        "Unable to save. Try a smaller photo or check your storage."
      );

    } finally {
      setSaving(false);
    }
  }

  // ========================================
  // LOADING SCREEN
  // ========================================

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator
          size="large"
          color={COLORS.blue}
        />

        <Text style={styles.loadingText}>
          Loading your progress...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>

      <StatusBar barStyle="dark-content" />

      {/* FIXED HEADER */}

      <View style={styles.header}>

        <TouchableOpacity
          style={styles.headerIcon}
          onPress={() =>
            scrollRef.current?.scrollTo({
              y: 0,
              animated: true,
            })
          }
          accessibilityLabel="Scroll to top"
        >
          <Ionicons
            name="chevron-back"
            size={26}
            color={COLORS.text}
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          My Progress
        </Text>

        <TouchableOpacity
          style={styles.headerIcon}
          onPress={() =>
            scrollRef.current?.scrollTo({
              y: checkInY,
              animated: true,
            })
          }
          accessibilityLabel="Go to daily check-in"
        >
          <Ionicons
            name="add-circle-outline"
            size={27}
            color={COLORS.blue}
          />
        </TouchableOpacity>

      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
      >

        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          {/* STATUS MESSAGE */}

          {message !== "" && (
            <TouchableOpacity
              style={styles.messageBox}
              onPress={() => setMessage("")}
            >
              <Text style={styles.messageText}>
                {message}
              </Text>
            </TouchableOpacity>
          )}

          {loadError && (
            <TouchableOpacity
              style={styles.retryButton}
              onPress={loadRecords}
            >
              <Text style={styles.buttonText}>
                Retry
              </Text>
            </TouchableOpacity>
          )}

          {/* PERIOD SELECTOR */}

          <View style={styles.periodSelector}>

            {PERIODS.map((item) => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.periodButton,
                  period === item &&
                    styles.activePeriod,
                ]}
                onPress={() => setPeriod(item)}
              >

                <Text
                  style={[
                    styles.periodText,
                    period === item &&
                      styles.activePeriodText,
                  ]}
                >
                  {item}
                </Text>

              </TouchableOpacity>
            ))}

          </View>

          {/* PROGRESS GRAPH */}

          <ProgressChart
            key={`${period}-${records[0]?.createdAt || ""}`}
            records={records}
            period={period}
          />

          <Text style={styles.graphCaption}>
            Productivity score · 5/5 = 100%
          </Text>

          {/* STREAK CARD */}

          <View style={styles.streakCard}>

            <View style={styles.streakItem}>

              <Ionicons
                name="flame"
                size={34}
                color="#FF853D"
              />

              <View style={styles.streakInfo}>

                <Text style={styles.streakLabel}>
                  Streak
                </Text>

                <Text style={styles.streakNumber}>
                  {streaks.current}{" "}
                  {streaks.current === 1
                    ? "Day"
                    : "Days"}
                </Text>

              </View>

            </View>

            <View style={styles.divider} />

            <View style={styles.streakItem}>

              <Ionicons
                name="trophy"
                size={30}
                color="#F8AE26"
              />

              <View style={styles.streakInfo}>

                <Text style={styles.streakLabel}>
                  Best Streak
                </Text>

                <Text style={styles.streakNumber}>
                  {streaks.best}{" "}
                  {streaks.best === 1
                    ? "Day"
                    : "Days"}
                </Text>

              </View>

            </View>

          </View>

          {/* RECENT ACHIEVEMENTS */}

          <View style={styles.sectionHeader}>

            <Text style={styles.sectionTitle}>
              Recent Achievements
            </Text>

            {records.length > 1 && (
              <TouchableOpacity
                style={styles.viewAll}
                onPress={() => setExpanded(!expanded)}
              >

                <Text style={styles.viewAllText}>
                  {expanded ? "Show Less" : "View All"}
                </Text>

                <Ionicons
                  name={
                    expanded
                      ? "chevron-up"
                      : "chevron-forward"
                  }
                  size={16}
                  color={COLORS.blue}
                />

              </TouchableOpacity>
            )}

          </View>

          {records.length === 0 ? (

            <View style={styles.emptyCard}>

              <Ionicons
                name="ribbon-outline"
                size={32}
                color={COLORS.blue}
              />

              <Text style={styles.emptyText}>
                Complete your first daily check-in to
                see your achievements here.
              </Text>

            </View>

          ) : (

            records
              .slice(0, expanded ? records.length : 1)
              .map((item) => (

                <View
                  key={item.date}
                  style={styles.achievementCard}
                >

                  {item.photo ? (

                    <Image
                      source={{ uri: item.photo }}
                      style={styles.achievementImage}
                    />

                  ) : (

                    <View style={styles.achievementIcon}>

                      <Ionicons
                        name="checkmark-circle"
                        size={29}
                        color={COLORS.blue}
                      />

                    </View>

                  )}

                  <View style={styles.achievementInfo}>

                    <Text
                      style={styles.achievementTitle}
                      numberOfLines={
                        expanded ? undefined : 2
                      }
                    >
                      {item.accomplishment}
                    </Text>

                    <Text style={styles.achievementDate}>
                      {displayTime(item.createdAt)}
                    </Text>

                    {expanded && item.obstacle ? (
                      <Text style={styles.obstacleText}>
                        Reflection: {item.obstacle}
                      </Text>
                    ) : null}

                  </View>

                  <Text style={styles.achievementScore}>
                    {item.rating}/5
                  </Text>

                </View>

              ))
          )}

          {/* SECTION SEPARATOR */}

          <View style={styles.separator} />

          {/* DAILY CHECK-IN */}

          <View
            onLayout={(event) =>
              setCheckInY(
                event.nativeEvent.layout.y
              )
            }
          >

            <Text style={styles.checkInLabel}>
              DAILY CHECK-IN
            </Text>

            <Text style={styles.mainTitle}>
              Reflect on today.
            </Text>

            <Text style={styles.subtitle}>
              Every small action brings you{"\n"}
              closer to the person you want to become.
            </Text>

            {/* MAIN FORM */}

            <View style={styles.formCard}>

              <Text style={styles.question}>
                What did you accomplish today?
              </Text>

              <View style={styles.inputBox}>

                <TextInput
                  style={styles.mainInput}
                  placeholder="e.g. Studied Python for 2 hours..."
                  placeholderTextColor={
                    COLORS.placeholder
                  }
                  value={accomplishment}
                  onChangeText={setAccomplishment}
                  multiline
                  maxLength={500}
                  editable={!saving}
                  textAlignVertical="top"
                />

                {/* PHOTO UPLOAD */}

                {photo ? (

                  <View style={styles.photoContainer}>

                    <TouchableOpacity
                      onPress={selectPhoto}
                      disabled={saving}
                    >
                      <Image
                        source={{ uri: photo }}
                        style={styles.photoPreview}
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.removePhoto}
                      onPress={() => setPhoto(null)}
                      disabled={saving}
                      accessibilityLabel="Remove photo"
                    >

                      <Ionicons
                        name="close-circle"
                        size={31}
                        color="white"
                      />

                    </TouchableOpacity>

                  </View>

                ) : (

                  <TouchableOpacity
                    style={styles.photoButton}
                    onPress={selectPhoto}
                    disabled={saving}
                    activeOpacity={0.65}
                  >

                    <Ionicons
                      name="camera-outline"
                      size={31}
                      color={COLORS.blue}
                    />

                    <Text style={styles.addPhotoText}>
                      Add Photo
                    </Text>

                    <Text style={styles.recommended}>
                      (Recommended)
                    </Text>

                  </TouchableOpacity>

                )}

              </View>

              {/* PRODUCTIVITY RATING */}

              <Text style={styles.questionSpacing}>
                How productive was today?
              </Text>

              <View style={styles.ratingRow}>

                {[1, 2, 3, 4, 5].map((number) => {

                  const selected = rating === number;

                  return (
                    <TouchableOpacity
                      key={number}
                      style={[
                        styles.ratingCircle,
                        selected &&
                          styles.activeRatingCircle,
                      ]}
                      onPress={() => setRating(number)}
                      disabled={saving}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={
                        `Productivity ${number} out of 5`
                      }
                      accessibilityState={{
                        selected,
                      }}
                    >

                      <View
                        style={[
                          styles.ratingInner,
                          selected &&
                            styles.activeRatingInner,
                        ]}
                      >

                        <Text
                          style={[
                            styles.ratingNumber,
                            selected &&
                              styles.activeRatingText,
                          ]}
                        >
                          {number}
                        </Text>

                      </View>

                    </TouchableOpacity>
                  );
                })}

              </View>

              {/* OBSTACLE INPUT */}

              <Text style={styles.questionSpacing}>
                What affected your progress today?
              </Text>

              <TextInput
                style={styles.obstacleInput}
                placeholder="e.g. Got distracted by social media..."
                placeholderTextColor={
                  COLORS.placeholder
                }
                value={obstacle}
                onChangeText={setObstacle}
                multiline
                maxLength={500}
                editable={!saving}
              />

            </View>

            {/* SUGGESTION CARD */}

            <View style={styles.suggestionBox}>

              <Ionicons
                name="bulb"
                size={30}
                color="#F9B52A"
              />

              <View style={styles.suggestionContent}>

                <Text style={styles.suggestionTitle}>
                  Suggestion:
                </Text>

                <Text style={styles.suggestionText}>
                  {SUGGESTIONS[rating]}
                </Text>

              </View>

            </View>

            {/* COMPLETE BUTTON */}

            <TouchableOpacity
              style={[
                styles.completeButton,
                (saving || loadError) &&
                  styles.disabled,
              ]}
              onPress={completeCheckIn}
              disabled={saving || loadError}
              activeOpacity={0.8}
            >

              {saving ? (

                <ActivityIndicator color="white" />

              ) : (

                <Text style={styles.buttonText}>
                  {todayRecord
                    ? "Update Today's Check-in"
                    : "Complete Check-in"}
                </Text>

              )}

            </TouchableOpacity>

            <Text style={styles.footerText}>
              {todayRecord
                ? "Today's check-in is saved. You can edit it anytime."
                : "Small steps today. Bigger progress tomorrow."}
            </Text>

          </View>

        </ScrollView>

      </KeyboardAvoidingView>

      {/* FIXED BOTTOM NAVIGATION */}

      <View style={styles.bottomNav}>

        {[
          {
            name: "Home",
            icon: "home-outline",
          },
          {
            name: "Progress",
            icon: "bar-chart",
          },
          {
            name: "Goals",
            icon: "ribbon-outline",
          },
          {
            name: "Profile",
            icon: "person-outline",
          },
        ].map((item) => {

          const active = item.name === "Progress";

          return (
            <TouchableOpacity
              key={item.name}
              style={styles.navItem}
              onPress={() => {
                Keyboard.dismiss();

                if (!active) {
                  setMessage(
                    `${item.name} screen coming soon.`
                  );
                }

                scrollRef.current?.scrollTo({
                  y: 0,
                  animated: true,
                });
              }}
            >

              <Ionicons
                name={item.icon}
                size={24}
                color={
                  active
                    ? COLORS.blue
                    : COLORS.secondary
                }
              />

              <Text
                style={[
                  styles.navText,
                  active && styles.activeNavText,
                ]}
              >
                {item.name}
              </Text>

            </TouchableOpacity>
          );
        })}

      </View>

    </SafeAreaView>
  );
}

// ==========================================
// UI DESIGN AND STYLING
// ==========================================

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.background,
  },

  loadingText: {
    marginTop: 14,
    color: COLORS.secondary,
  },

  content: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 30,
  },

  // HEADER

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 62,
    paddingHorizontal: 14,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },

  headerIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -0.5,
  },

  // MESSAGES

  messageBox: {
    backgroundColor: COLORS.lightBlue,
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
  },

  messageText: {
    color: "#2455B8",
    fontWeight: "600",
    fontSize: 14,
  },

  retryButton: {
    padding: 14,
    backgroundColor: COLORS.blue,
    borderRadius: 18,
    alignItems: "center",
    marginBottom: 15,
  },

  // PERIOD SELECTOR

  periodSelector: {
    flexDirection: "row",
    backgroundColor: "#EEF1F8",
    borderRadius: 27,
    padding: 3,
    marginTop: 10,
  },

  periodButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
  },

  activePeriod: {
    backgroundColor: COLORS.blue,

    shadowColor: COLORS.blue,
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },

  periodText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#344054",
  },

  activePeriodText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  // GRAPH

  graphContainer: {
    marginTop: 12,
    minHeight: 205,
  },

  graphCaption: {
    fontSize: 12,
    color: COLORS.secondary,
    textAlign: "center",
    marginBottom: 16,
  },

  // STREAKS

  streakCard: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    borderRadius: 22,
    paddingVertical: 18,
    alignItems: "center",

    shadowColor: "#9AABCD",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 3,
  },

  streakItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  streakInfo: {
    marginLeft: 10,
    flexShrink: 1,
  },

  streakLabel: {
    fontSize: 13,
    color: COLORS.secondary,
    fontWeight: "500",
  },

  streakNumber: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.text,
    marginTop: 4,
  },

  divider: {
    height: 38,
    width: 1,
    backgroundColor: COLORS.border,
  },

  // ACHIEVEMENTS

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 26,
    marginBottom: 13,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: -0.4,
    flexShrink: 1,
  },

  viewAll: {
    flexDirection: "row",
    alignItems: "center",
  },

  viewAllText: {
    color: COLORS.blue,
    fontSize: 14,
    fontWeight: "600",
  },

  achievementCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    padding: 11,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },

  achievementImage: {
    width: 59,
    height: 56,
    borderRadius: 13,
    resizeMode: "cover",
  },

  achievementIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: COLORS.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },

  achievementInfo: {
    flex: 1,
    marginHorizontal: 12,
  },

  achievementTitle: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: "700",
    lineHeight: 20,
  },

  achievementDate: {
    fontSize: 12,
    marginTop: 5,
    color: COLORS.secondary,
  },

  achievementScore: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.green,
  },

  obstacleText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.secondary,
    marginTop: 8,
  },

  emptyCard: {
    padding: 18,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    flexDirection: "row",
    alignItems: "center",
  },

  emptyText: {
    fontSize: 14,
    color: COLORS.secondary,
    lineHeight: 20,
    marginLeft: 12,
    flex: 1,
  },

  separator: {
    height: 1,
    backgroundColor: "#E3E8F2",
    marginVertical: 28,
  },

  // DAILY CHECK-IN

  checkInLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.blue,
    letterSpacing: 2,
    marginBottom: 10,
    textAlign: "center",
  },

  mainTitle: {
    fontSize: 30,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.8,
    textAlign: "center",
  },

  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: "#475467",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 23,
  },

  // FORM

  formCard: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 15,

    shadowColor: "#A1B3D8",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 2,
  },

  question: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 12,
    letterSpacing: -0.4,
  },

  questionSpacing: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
    marginTop: 26,
    marginBottom: 13,
    letterSpacing: -0.4,
  },

  inputBox: {
    backgroundColor: COLORS.input,
    borderRadius: 18,
    overflow: "hidden",
  },

  mainInput: {
    color: COLORS.text,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 15,
    minHeight: 60,
    maxHeight: 150,
  },

  // PHOTO

  photoButton: {
    backgroundColor: "#EBEDF7",
    borderRadius: 18,
    height: 120,
    alignItems: "center",
    justifyContent: "center",
  },

  addPhotoText: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.text,
    marginTop: 6,
  },

  recommended: {
    fontSize: 14,
    color: COLORS.secondary,
    marginTop: 2,
  },

  photoContainer: {
    position: "relative",
  },

  photoPreview: {
    width: "100%",
    height: 180,
    borderRadius: 18,
    resizeMode: "cover",
  },

  removePhoto: {
    position: "absolute",
    right: 10,
    top: 10,
    borderRadius: 25,
    backgroundColor: "rgba(0,0,0,0.3)",
  },

  // PRODUCTIVITY

  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  ratingCircle: {
    width: "18%",
    maxWidth: 60,
    aspectRatio: 1,
    borderRadius: 60,
    backgroundColor: COLORS.input,
    alignItems: "center",
    justifyContent: "center",
  },

  activeRatingCircle: {
    backgroundColor: COLORS.selectedBlue,
  },

  ratingInner: {
    width: "72%",
    aspectRatio: 1,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
  },

  activeRatingInner: {
    backgroundColor: COLORS.blue,

    shadowColor: COLORS.blue,
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 4,
  },

  ratingNumber: {
    fontWeight: "600",
    fontSize: 20,
    color: COLORS.text,
  },

  activeRatingText: {
    color: COLORS.white,
    fontWeight: "700",
  },

  obstacleInput: {
    borderRadius: 16,
    backgroundColor: COLORS.input,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    minHeight: 50,
    maxHeight: 150,
    color: COLORS.text,
  },

  // SUGGESTION

  suggestionBox: {
    backgroundColor: "#E0EBFF",
    borderRadius: 21,
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    marginTop: 15,
  },

  suggestionContent: {
    flex: 1,
    marginLeft: 13,
  },

  suggestionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#172B4D",
  },

  suggestionText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 3,
    color: "#344766",
  },

  // COMPLETE BUTTON

  completeButton: {
    backgroundColor: COLORS.blue,
    borderRadius: 30,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
    paddingHorizontal: 15,

    shadowColor: COLORS.blue,
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },

  buttonText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },

  disabled: {
    opacity: 0.5,
  },

  footerText: {
    color: COLORS.secondary,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 15,
  },

  // BOTTOM NAVIGATION

  bottomNav: {
    backgroundColor: COLORS.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    paddingBottom: 10,
  },

  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },

  navText: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 4,
    fontWeight: "500",
  },

  activeNavText: {
    color: COLORS.blue,
    fontWeight: "700",
  },

});