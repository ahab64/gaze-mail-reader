cmake_minimum_required(VERSION 3.16)
project(tobii-bridge C)

# Set the path to the Tobii Stream Engine SDK
# Download from: https://developer.tobii.com/pc-gaming/downloads/
set(TOBII_SDK_DIR "" CACHE PATH "Path to the Tobii Stream Engine SDK root")

if(NOT TOBII_SDK_DIR)
    message(FATAL_ERROR
        "Set TOBII_SDK_DIR to the Tobii Stream Engine SDK directory, e.g.:\n"
        "  cmake -DTOBII_SDK_DIR=/path/to/tobii_stream_engine ..")
endif()

add_executable(tobii-bridge main.c)

target_include_directories(tobii-bridge PRIVATE "${TOBII_SDK_DIR}/include")

if(WIN32)
    target_link_directories(tobii-bridge PRIVATE "${TOBII_SDK_DIR}/lib/x64")
    target_link_libraries(tobii-bridge tobii_stream_engine)
else()
    target_link_directories(tobii-bridge PRIVATE "${TOBII_SDK_DIR}/lib")
    target_link_libraries(tobii-bridge tobii_stream_engine)
endif()
